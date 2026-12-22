import { Chess } from 'chess.js';
import {
  buildMoveExplanation,
  classifyMove,
  detectGamePhase,
  resolveGameStartFen,
  summarizeGameAnalysis,
  uciToSan,
} from './analysis';
import { isBookPly, matchOpening } from './openings';
import { AnalyzedMove, EngineLine, EngineScore, GameAnalysis, SavedGame } from './types';

interface PendingSearch {
  resolve: (result: { bestMove: string; lines: EngineLine[] }) => void;
  reject: (err: Error) => void;
  linesMap: Map<number, EngineLine>;
  timer?: number;
}

/**
 * Real Stockfish 19 Lite Single-Threaded WASM Web Worker manager.
 * Runs completely off the main thread so the UI never freezes.
 */
class StockfishClient {
  private worker: Worker | null = null;
  private ready = false;
  private initPromise: Promise<void> | null = null;
  private pending: PendingSearch | null = null;
  private queue: Array<() => Promise<void>> = [];
  private busy = false;
  private analysisAborted = false;
  public engineName = 'Stockfish 19 Lite';

  private ensureWorker(): Promise<void> {
    if (this.ready && this.worker) return Promise.resolve();
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      try {
        const w = new Worker('/stockfish/stockfish.js');
        this.worker = w;

        let uciOk = false;
        const timeout = window.setTimeout(() => {
          if (!this.ready) {
            this.initPromise = null;
            reject(new Error('Stockfish engine initialization timed out'));
          }
        }, 12000);

        w.onmessage = (evt: MessageEvent<string>) => {
          const line = typeof evt.data === 'string' ? evt.data.trim() : '';
          if (!line) return;

          if (line.startsWith('id name ')) {
            this.engineName = line.slice(8).trim();
          } else if (line === 'uciok') {
            uciOk = true;
            w.postMessage('setoption name Hash value 32');
            w.postMessage('setoption name MultiPV value 2');
            w.postMessage('isready');
          } else if (line === 'readyok' && uciOk && !this.ready) {
            this.ready = true;
            window.clearTimeout(timeout);
            resolve();
          } else {
            this.handleSearchLine(line);
          }
        };

        w.onerror = () => {
          window.clearTimeout(timeout);
          this.initPromise = null;
          this.ready = false;
          reject(new Error('Stockfish Web Worker failed to load'));
        };

        w.postMessage('uci');
      } catch (err) {
        this.initPromise = null;
        reject(err instanceof Error ? err : new Error('Worker unsupported'));
      }
    });

    return this.initPromise;
  }

  private currentTurn: 'w' | 'b' = 'w';

  private handleSearchLine(line: string) {
    if (!this.pending) return;

    if (line.startsWith('info ') && line.includes(' pv ') && line.includes(' score ')) {
      const depthMatch = line.match(/\bdepth (\d+)/);
      const multipvMatch = line.match(/\bmultipv (\d+)/);
      const cpMatch = line.match(/\bscore cp (-?\d+)/);
      const mateMatch = line.match(/\bscore mate (-?\d+)/);
      const pvMatch = line.match(/\bpv (.+)$/);

      if (!pvMatch) return;
      const pv = pvMatch[1].trim().split(/\s+/);
      const uciMove = pv[0];
      if (!uciMove) return;

      const depth = depthMatch ? parseInt(depthMatch[1], 10) : 1;
      const mpv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;

      // UCI scores are from the side-to-move's perspective -> normalize to White's perspective
      const sign = this.currentTurn === 'w' ? 1 : -1;
      let score: EngineScore = { cp: 0 };
      if (mateMatch) {
        score = { cp: parseInt(mateMatch[1], 10) * sign > 0 ? 30000 : -30000, mate: parseInt(mateMatch[1], 10) * sign };
      } else if (cpMatch) {
        score = { cp: parseInt(cpMatch[1], 10) * sign };
      }

      const existing = this.pending.linesMap.get(mpv);
      if (!existing || depth >= existing.depth) {
        this.pending.linesMap.set(mpv, { uciMove, score, pv, depth });
      }
    } else if (line.startsWith('bestmove ')) {
      const parts = line.split(/\s+/);
      const bestMove = parts[1] && parts[1] !== '(none)' ? parts[1] : '';
      const p = this.pending;
      this.pending = null;
      if (p.timer) window.clearTimeout(p.timer);
      const lines = Array.from(p.linesMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, v]) => v);
      p.resolve({ bestMove, lines });
    }
  }

  private runSerial<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          resolve(await fn());
        } catch (e) {
          reject(e);
        }
      });
      this.drain();
    });
  }

  private async drain() {
    if (this.busy) return;
    this.busy = true;
    while (this.queue.length > 0) {
      const next = this.queue.shift();
      if (next) await next();
    }
    this.busy = false;
  }

  private async rawAnalyze(
    fen: string,
    opts: { depth?: number; moveTimeMs?: number; multiPv?: number; skillLevel?: number }
  ): Promise<{ bestMove: string; lines: EngineLine[] }> {
    await this.ensureWorker();
    const w = this.worker;
    if (!w) throw new Error('Stockfish worker unavailable');

    this.currentTurn = (fen.split(' ')[1] as 'w' | 'b') || 'w';
    const multiPv = opts.multiPv ?? 2;
    const skill = opts.skillLevel ?? 20;

    return new Promise((resolve, reject) => {
      if (this.pending) {
        try {
          w.postMessage('stop');
        } catch {
          // ignore
        }
      }
      const timer = window.setTimeout(() => {
        if (this.pending) {
          w.postMessage('stop');
        }
      }, (opts.moveTimeMs ?? 4000) + 5000);

      this.pending = {
        resolve,
        reject,
        linesMap: new Map(),
        timer,
      };

      w.postMessage(`setoption name Skill Level value ${Math.max(0, Math.min(20, skill))}`);
      w.postMessage(`setoption name MultiPV value ${multiPv}`);
      w.postMessage(`position fen ${fen}`);
      if (opts.moveTimeMs && opts.depth) {
        w.postMessage(`go depth ${opts.depth} movetime ${opts.moveTimeMs}`);
      } else if (opts.moveTimeMs) {
        w.postMessage(`go movetime ${opts.moveTimeMs}`);
      } else {
        w.postMessage(`go depth ${opts.depth ?? 10}`);
      }
    });
  }

  /** Fast single-position evaluation for the live eval bar or hints */
  public async evaluatePosition(fen: string, depth = 11, multiPv = 2): Promise<{ bestMove: string; lines: EngineLine[] }> {
    const chess = new Chess(fen);
    if (chess.isGameOver()) {
      const score: EngineScore = chess.isCheckmate()
        ? { cp: chess.turn() === 'w' ? -30000 : 30000, mate: chess.turn() === 'w' ? -1 : 1 }
        : { cp: 0 };
      return { bestMove: '', lines: [{ uciMove: '', score, pv: [], depth: 0 }] };
    }
    return this.runSerial(() => this.rawAnalyze(fen, { depth, moveTimeMs: 1200, multiPv, skillLevel: 20 }));
  }

  /** Choose an AI move tuned to the selected AIProfile rating */
  public async getAiMove(fen: string, skillLevel: number, depth: number, moveTimeMs: number): Promise<string> {
    const chess = new Chess(fen);
    const legal = chess.moves({ verbose: true });
    if (legal.length === 0) return '';
    if (legal.length === 1) return `${legal[0].from}${legal[0].to}${legal[0].promotion ?? ''}`;

    try {
      const res = await this.runSerial(() =>
        this.rawAnalyze(fen, {
          depth,
          moveTimeMs,
          multiPv: skillLevel <= 6 ? 3 : 1,
          skillLevel,
        })
      );
      if (res.bestMove) {
        // For novice bots, occasionally pick 2nd/3rd candidate move for human realism
        if (skillLevel <= 3 && res.lines.length >= 2 && Math.random() < 0.4) {
          return res.lines[1].uciMove;
        }
        return res.bestMove;
      }
    } catch {
      // Fall back to safe deterministic legal move if Worker failed to load
    }
    const pick = legal[Math.floor(Math.random() * legal.length)];
    return `${pick.from}${pick.to}${pick.promotion ?? ''}`;
  }

  public abortAnalysis() {
    this.analysisAborted = true;
    try {
      this.worker?.postMessage('stop');
    } catch {
      // ignore
    }
  }

  /** Analyze an entire completed game ply-by-ply using real Stockfish 19 calculations */
  public async analyzeGame(
    game: SavedGame,
    opts: { depth?: number; onProgress?: (done: number, total: number, partialMoves: AnalyzedMove[]) => void } = {}
  ): Promise<GameAnalysis> {
    this.analysisAborted = false;
    const depth = opts.depth ?? 10;

    // Reconstruct every FEN position in the game safely via chess.js
    const startFen = resolveGameStartFen(game);
    const chess = new Chess(startFen);
    const positions: Array<{
      ply: number;
      moveNumber: number;
      color: 'w' | 'b';
      san: string;
      uci: string;
      from: string;
      to: string;
      fenBefore: string;
      fenAfter: string;
    }> = [];

    for (let i = 0; i < game.movesSan.length; i++) {
      const fenBefore = chess.fen();
      let mv = null;
      try {
        mv = chess.move(game.movesSan[i]);
      } catch {
        mv = null;
      }
      if (!mv && game.movesUci?.[i] && game.movesUci[i].length >= 4) {
        const u = game.movesUci[i];
        try {
          mv = chess.move({
            from: u.slice(0, 2),
            to: u.slice(2, 4),
            promotion: u[4] as 'q' | 'r' | 'b' | 'n' | undefined,
          });
        } catch {
          mv = null;
        }
      }
      if (!mv) break;
      const fenAfter = chess.fen();
      positions.push({
        ply: i + 1,
        moveNumber: Math.floor(i / 2) + 1,
        color: mv.color,
        san: mv.san,
        uci: `${mv.from}${mv.to}${mv.promotion ?? ''}`,
        from: mv.from,
        to: mv.to,
        fenBefore,
        fenAfter,
      });
    }

    const total = positions.length;
    const evalCache: Array<{ bestMove: string; lines: EngineLine[] }> = [];

    // Evaluate starting position plus each position after each move (total + 1 evaluations)
    evalCache.push(await this.evaluatePosition(startFen, Math.min(depth, 10), 2));

    const analyzedMoves: AnalyzedMove[] = [];

    for (let i = 0; i < total; i++) {
      if (this.analysisAborted) break;
      const pos = positions[i];
      const beforeEval = evalCache[i];

      const afterRes = await this.evaluatePosition(pos.fenAfter, depth, 2);
      evalCache.push(afterRes);

      const bestLine = beforeEval.lines[0] ?? null;
      const secondLine = beforeEval.lines[1] ?? null;

      // Determine mate/cp scores accurately from White's POV
      const evalBefore: EngineScore = bestLine?.score ?? { cp: 0 };
      const afterCheck = new Chess(pos.fenAfter);
      let evalAfter: EngineScore = afterRes.lines[0]?.score ?? { cp: 0 };
      if (afterCheck.isCheckmate()) {
        evalAfter = { cp: pos.color === 'w' ? 30000 : -30000, mate: pos.color === 'w' ? 1 : -1 };
      } else if (afterCheck.isDraw()) {
        evalAfter = { cp: 0 };
      }

      const isBook = isBookPly(game.movesSan, pos.ply);
      const cls = classifyMove({
        playedUci: pos.uci,
        bestLine,
        secondLine,
        evalBefore,
        evalAfter,
        color: pos.color,
        isBookMove: isBook,
        fenBefore: pos.fenBefore,
      });

      const bestUci = bestLine?.uciMove || pos.uci;
      const bestSan = uciToSan(pos.fenBefore, bestUci) || pos.san;
      const explanation = buildMoveExplanation(
        cls.classification,
        pos.san,
        bestSan,
        evalBefore,
        evalAfter,
        pos.color
      );

      analyzedMoves.push({
        ply: pos.ply,
        moveNumber: pos.moveNumber,
        color: pos.color,
        san: pos.san,
        uci: pos.uci,
        from: pos.from,
        to: pos.to,
        fenBefore: pos.fenBefore,
        fenAfter: pos.fenAfter,
        evalBefore,
        evalAfter,
        winChanceBefore: cls.winChanceBefore,
        winChanceAfter: cls.winChanceAfter,
        winChanceLoss: cls.winChanceLoss,
        accuracy: Math.round(cls.accuracy * 10) / 10,
        classification: cls.classification,
        bestMoveUci: bestUci,
        bestMoveSan: bestSan,
        bestLine: bestLine?.pv ?? [bestUci],
        phase: detectGamePhase(pos.fenBefore, pos.moveNumber),
        explanationEn: explanation.en,
        explanationAr: explanation.ar,
      });

      opts.onProgress?.(i + 1, total, [...analyzedMoves]);

      // Yield a tick to keep UI 60fps responsive on mobile devices
      await new Promise((r) => setTimeout(r, 0));
    }

    const matchedOpening = matchOpening(game.movesSan);
    return summarizeGameAnalysis(
      game.id,
      analyzedMoves,
      depth,
      matchedOpening ? { name: matchedOpening.name, eco: matchedOpening.eco } : undefined
    );
  }
}

export const stockfishClient = new StockfishClient();
