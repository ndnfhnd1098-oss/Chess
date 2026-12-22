import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Copy,
  Cpu,
  Pause,
  Play,
  Send,
  Share2,
  Square,
  Upload,
  Check,
} from 'lucide-react';
import {
  buildSafeGameTimeline,
  CLASSIFICATION_META,
  formatEvalScore,
  resolveGameStartFen,
  scoreToWinChance,
} from '../game/analysis';
import { chessAudio } from '../game/sound';
import { stockfishClient } from '../game/stockfishClient';
import { getCopy } from '../i18n/translations';
import {
  AnalyzedMove,
  AppSettings,
  BoardArrow,
  GameAnalysis,
  MoveClassification,
  SavedGame,
} from '../game/types';
import { ChessBoard } from './ChessBoard';
import { EvalBar } from './EvalBar';

interface AnalysisViewProps {
  settings: AppSettings;
  games: SavedGame[];
  selectedGameId: string | null;
  onSelectGame: (id: string) => void;
  onAnalysisComplete: (gameId: string, analysis: GameAnalysis) => void;
  onImportGame: (game: SavedGame) => void;
  onBack?: () => void;
}

interface ChatMessage {
  role: 'user' | 'coach';
  text: string;
}

const ORDERED_CLASSES: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'blunder',
];

export function AnalysisView({
  settings,
  games,
  selectedGameId,
  onSelectGame,
  onAnalysisComplete,
  onImportGame,
  onBack,
}: AnalysisViewProps) {
  const t = getCopy(settings.language);
  const isAr = settings.language === 'ar';

  const activeGame = useMemo(
    () => games.find((g) => g.id === selectedGameId) ?? games[0] ?? null,
    [games, selectedGameId]
  );

  const [ply, setPly] = useState(0);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [partialMoves, setPartialMoves] = useState<AnalyzedMove[]>([]);
  const [depthChoice, setDepthChoice] = useState(10);
  const [sideTab, setSideTab] = useState<'review' | 'coach'>('review');
  const [flipped, setFlipped] = useState(false);
  const [copiedPgn, setCopiedPgn] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [pgnInput, setPgnInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  // Coach state
  const [coachMessages, setCoachMessages] = useState<ChatMessage[]>([]);
  const [coachInput, setCoachInput] = useState('');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const coachEndRef = useRef<HTMLDivElement>(null);

  // Precompute all FEN positions safely for instant zero-lag replay
  const timeline = useMemo(() => buildSafeGameTimeline(activeGame), [activeGame]);

  useEffect(() => {
    setPly(0);
    setAutoPlaying(false);
    setPartialMoves([]);
    setCoachMessages([]);
    setCoachError(null);
    setShareStatus(null);
  }, [activeGame?.id]);

  // Auto-play replay timer
  useEffect(() => {
    if (!autoPlaying) return;
    if (ply >= timeline.length - 1) {
      setAutoPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setPly((p) => {
        const next = Math.min(timeline.length - 1, p + 1);
        chessAudio.playMove();
        return next;
      });
    }, 850);
    return () => window.clearTimeout(timer);
  }, [autoPlaying, ply, timeline.length]);

  // Keyboard replay navigation (ArrowLeft / ArrowRight / Home / End)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        setAutoPlaying(false);
        setPly((p) => Math.min(timeline.length - 1, p + 1));
      } else if (e.key === 'ArrowLeft') {
        setAutoPlaying(false);
        setPly((p) => Math.max(0, p - 1));
      } else if (e.key === 'Home') {
        setAutoPlaying(false);
        setPly(0);
      } else if (e.key === 'End') {
        setAutoPlaying(false);
        setPly(timeline.length - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [timeline.length]);

  const analysis = activeGame?.analysis ?? null;
  const movesAnalyzed: AnalyzedMove[] = analysis?.moves ?? partialMoves;
  const currentFrame = timeline[Math.min(ply, timeline.length - 1)] ?? timeline[0];
  const currentAnalyzed = ply > 0 ? movesAnalyzed[ply - 1] ?? null : null;

  // Play subtle brilliant chime when stepping onto a brilliant move
  useEffect(() => {
    if (currentAnalyzed?.classification === 'brilliant') {
      chessAudio.playBrilliant();
    }
  }, [currentAnalyzed?.ply, currentAnalyzed?.classification]);

  // Build SVG arrows for current move: green best-move arrow when played move wasn't best
  const arrows: BoardArrow[] = useMemo(() => {
    if (!currentAnalyzed) return [];
    const out: BoardArrow[] = [];
    if (
      currentAnalyzed.bestMoveUci &&
      currentAnalyzed.bestMoveUci.length >= 4 &&
      ['inaccuracy', 'mistake', 'blunder', 'good'].includes(currentAnalyzed.classification)
    ) {
      out.push({
        from: currentAnalyzed.bestMoveUci.slice(0, 2),
        to: currentAnalyzed.bestMoveUci.slice(2, 4),
        color: '#2ea577',
        opacity: 0.85,
      });
    }
    return out;
  }, [currentAnalyzed]);

  const badgeSquare = useMemo(() => {
    if (!currentAnalyzed) return null;
    return { square: currentAnalyzed.to, classification: currentAnalyzed.classification };
  }, [currentAnalyzed]);

  const handleRunAnalysis = async () => {
    if (!activeGame || analyzing) return;
    setAnalyzing(true);
    setProgress({ done: 0, total: activeGame.movesSan.length });
    setPartialMoves([]);
    try {
      const result = await stockfishClient.analyzeGame(activeGame, {
        depth: depthChoice,
        onProgress: (done, total, partials) => {
          setProgress({ done, total });
          setPartialMoves(partials);
        },
      });
      if (result.moves.length > 0) {
        onAnalysisComplete(activeGame.id, result);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleStopAnalysis = () => {
    stockfishClient.abortAnalysis();
    setAnalyzing(false);
  };

  const handleCopyPgn = () => {
    if (!activeGame) return;
    navigator.clipboard?.writeText(activeGame.pgn || activeGame.movesSan.join(' ')).catch(() => {});
    setCopiedPgn(true);
    window.setTimeout(() => setCopiedPgn(false), 1800);
  };

  const handleShareGame = async () => {
    if (!activeGame) return;
    try {
      const res = await fetch('/api/games/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ game: activeGame }),
      });
      const data = await res.json();
      if (data.shareId) {
        const url = `${window.location.origin}/?share=${data.shareId}`;
        navigator.clipboard?.writeText(url).catch(() => {});
        setShareStatus(isAr ? `تم نسخ رابط المشاركة: ${data.shareId}` : `Shared! Code: ${data.shareId}`);
      }
    } catch {
      setShareStatus(isAr ? 'تعذر إنشاء الرابط.' : 'Could not share right now.');
    }
  };

  const handleImportSubmit = () => {
    setImportError(null);
    const trimmed = pgnInput.trim();
    if (!trimmed) return;
    try {
      const c = new Chess();
      c.loadPgn(trimmed);
      const history = c.history({ verbose: true });
      if (history.length === 0) {
        setImportError(isAr ? 'لم يتم العثور على نقلات صالحة.' : 'No valid moves found in PGN.');
        return;
      }
      const imported: SavedGame = {
        id: `import_${Date.now()}`,
        whiteName: 'White',
        blackName: 'Black',
        whiteElo: 1200,
        blackElo: 1200,
        playerColor: 'w',
        mode: 'local',
        timeControlId: 'rapid-10-0',
        result: c.isCheckmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2',
        termination: 'Imported PGN',
        pgn: c.pgn(),
        movesSan: history.map((m) => m.san),
        movesUci: history.map((m) => `${m.from}${m.to}${m.promotion ?? ''}`),
        initialFen: resolveGameStartFen({ pgn: trimmed }),
        finalFen: c.fen(),
        createdAt: Date.now(),
      };
      onImportGame(imported);
      onSelectGame(imported.id);
      setPgnInput('');
      setShowImport(false);
    } catch {
      setImportError(isAr ? 'صيغة PGN غير صالحة.' : 'Invalid PGN format.');
    }
  };

  const askCoach = async (question: string) => {
    if (!activeGame || !analysis || coachLoading) return;
    const q = question.trim();
    if (!q) return;

    const nextHistory: ChatMessage[] = [...coachMessages, { role: 'user', text: q }];
    setCoachMessages(nextHistory);
    setCoachInput('');
    setCoachLoading(true);
    setCoachError(null);

    const keyBlunders = analysis.moves
      .filter((m) => m.classification === 'blunder' || m.classification === 'mistake')
      .sort((a, b) => b.winChanceLoss - a.winChanceLoss)
      .slice(0, 6)
      .map((m) => ({
        move: `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}`,
        classification: m.classification,
        bestMove: m.bestMoveSan,
        evalBefore: formatEvalScore(m.evalBefore),
        evalAfter: formatEvalScore(m.evalAfter),
        winLossPct: Math.round(m.winChanceLoss),
      }));

    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          language: settings.language,
          history: nextHistory.slice(-6),
          analysisSummary: {
            white: activeGame.whiteName,
            black: activeGame.blackName,
            result: activeGame.result,
            termination: activeGame.termination,
            playerColor: activeGame.playerColor,
            opening: analysis.openingName ?? 'Unknown',
            whiteAccuracy: analysis.whiteAccuracy,
            blackAccuracy: analysis.blackAccuracy,
            whitePhases: analysis.whitePhases,
            blackPhases: analysis.blackPhases,
            whiteCounts: analysis.whiteCounts,
            blackCounts: analysis.blackCounts,
            keyBlundersAndMistakes: keyBlunders,
            movesSan: activeGame.movesSan.slice(0, 60),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoachError(data.error || 'AI Coach unavailable.');
      } else {
        setCoachMessages((prev) => [...prev, { role: 'coach', text: data.reply }]);
      }
    } catch {
      setCoachError(isAr ? 'تعذر الاتصال بالمدرب الذكي.' : 'Could not connect to AI Coach.');
    } finally {
      setCoachLoading(false);
      window.setTimeout(() => coachEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  };

  // Evaluation Graph SVG Path
  const evalPoints = useMemo(() => {
    const pts: Array<{ ply: number; win: number }> = [{ ply: 0, win: 50 }];
    for (const m of movesAnalyzed) {
      pts.push({ ply: m.ply, win: scoreToWinChance(m.evalAfter) });
    }
    return pts;
  }, [movesAnalyzed]);

  const evalPathD = useMemo(() => {
    if (evalPoints.length < 2) return '';
    const w = 600;
    const h = 110;
    return evalPoints
      .map((pt, idx) => {
        const x = (idx / (evalPoints.length - 1)) * w;
        const y = h - (pt.win / 100) * h;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [evalPoints]);

  const evalAreaD = useMemo(() => {
    if (!evalPathD) return '';
    return `${evalPathD} L 600 110 L 0 110 Z`;
  }, [evalPathD]);

  if (!activeGame) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center text-[var(--text-secondary)]">
        {isAr ? 'العب مباراة أولاً أو استورد PGN للتحليل.' : 'Play a game first or import a PGN to analyze.'}
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 flex flex-col gap-4 animate-view-enter">
      {/* Top Game Picker & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="h-10 px-2.5 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1 cursor-pointer hover:bg-[var(--surface-elevated)] shrink-0"
            >
              <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
              <span className="hidden sm:inline">{t.back}</span>
            </button>
          )}
          <select
            aria-label={t.selectGame}
            value={activeGame.id}
            onChange={(e) => onSelectGame(e.target.value)}
            className="h-10 px-3 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] max-w-full"
          >
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.whiteName} vs {g.blackName} ({g.result}){g.analysis ? ' · ✓' : ''}
              </option>
            ))}
          </select>

          <select
            aria-label="Engine depth"
            value={depthChoice}
            onChange={(e) => setDepthChoice(Number(e.target.value))}
            className="h-10 px-2.5 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-mono-num text-[var(--text-primary)]"
          >
            <option value={8}>Depth 8 (Fast)</option>
            <option value={10}>Depth 10 (Balanced)</option>
            <option value={12}>Depth 12 (Deep)</option>
          </select>

          {analyzing ? (
            <button
              type="button"
              onClick={handleStopAnalysis}
              className="h-10 px-4 rounded-md bg-red-600 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              {t.stopAnalysis} ({progress.done}/{progress.total})
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRunAnalysis}
              className="h-10 px-4 rounded-md bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Cpu className="w-4 h-4" />
              {analysis ? t.reanalyze : t.runAnalysis}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImport((v) => !v)}
            className="h-9 px-3 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {t.importPgn}
          </button>
          <button
            type="button"
            onClick={handleCopyPgn}
            className="h-9 px-3 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            {copiedPgn ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedPgn ? t.copied : t.exportPgn}
          </button>
          <button
            type="button"
            onClick={handleShareGame}
            className="h-9 px-3 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            {t.shareGame}
          </button>
        </div>
      </div>

      {shareStatus && <p className="text-xs text-[var(--accent-emerald)] font-medium">{shareStatus}</p>}

      {showImport && (
        <div className="p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col gap-2.5">
          <textarea
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
            placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ..."
            rows={3}
            className="w-full p-2.5 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-sm font-mono-num focus:outline-none"
          />
          {importError && <p className="text-xs text-red-500">{importError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="px-3 py-1.5 text-xs rounded-md bg-[var(--surface-elevated)] cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleImportSubmit}
              className="px-4 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent-emerald)] text-white cursor-pointer"
            >
              {t.importBtn}
            </button>
          </div>
        </div>
      )}

      {/* Main Split: Board + Replay & Eval Graph | Review / AI Coach Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-5 items-start">
        <div className="flex flex-col gap-2.5 w-full max-w-[510px] mx-auto">
          <div className="flex items-stretch gap-2.5 w-full">
            <div className="hidden sm:flex">
              <EvalBar score={currentAnalyzed?.evalAfter ?? { cp: 20 }} flipped={flipped} />
            </div>
            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={currentFrame.fen}
                settings={settings}
                flipped={flipped}
                interactive={false}
                lastMove={currentFrame.lastMove}
                arrows={arrows}
                badgeSquare={badgeSquare}
                testId="analysis-chess-board"
              />
            </div>
          </div>

          {/* Replay Playback Controls */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1" dir="ltr">
              <button
                type="button"
                aria-label="First move"
                onClick={() => {
                  setAutoPlaying(false);
                  setPly(0);
                }}
                className="w-10 h-10 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center cursor-pointer"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Previous move"
                onClick={() => {
                  setAutoPlaying(false);
                  setPly((p) => Math.max(0, p - 1));
                }}
                className="w-10 h-10 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={autoPlaying ? 'Pause replay' : 'Play replay'}
                onClick={() => setAutoPlaying((v) => !v)}
                className="w-10 h-10 rounded-md bg-[var(--accent-emerald)] text-white flex items-center justify-center cursor-pointer"
              >
                {autoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                aria-label="Next move"
                onClick={() => {
                  setAutoPlaying(false);
                  setPly((p) => Math.min(timeline.length - 1, p + 1));
                }}
                className="w-10 h-10 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Last move"
                onClick={() => {
                  setAutoPlaying(false);
                  setPly(timeline.length - 1);
                }}
                className="w-10 h-10 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center cursor-pointer"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono-num text-[var(--text-secondary)]">
              <span>
                {ply} / {timeline.length - 1}
              </span>
              <button
                type="button"
                onClick={() => setFlipped((v) => !v)}
                className="px-2.5 py-1.5 rounded bg-[var(--surface-elevated)] font-sans font-medium text-[var(--text-primary)] cursor-pointer"
              >
                {t.flipBoard}
              </button>
            </div>
          </div>

          {/* Interactive SVG Evaluation Graph */}
          <div className="p-3.5 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">{t.evalGraph}</span>
              {analysis?.openingName && (
                <span>
                  {analysis.eco} · {analysis.openingName}
                </span>
              )}
            </div>
            {evalPoints.length >= 2 ? (
              <div dir="ltr">
                <svg viewBox="0 0 600 110" className="w-full h-24 rounded bg-[#182022] overflow-hidden">
                <line x1="0" y1="55" x2="600" y2="55" stroke="rgba(255,255,255,0.2)" strokeDasharray="4 4" />
                <path d={evalAreaD} fill="rgba(240,238,228,0.88)" />
                <path d={evalPathD} fill="none" stroke="#2ea577" strokeWidth="2.2" />
                {/* Active ply marker */}
                {ply <= evalPoints.length - 1 && (
                  <line
                    x1={(ply / (evalPoints.length - 1)) * 600}
                    y1="0"
                    x2={(ply / (evalPoints.length - 1)) * 600}
                    y2="110"
                    stroke="#d9a441"
                    strokeWidth="2"
                  />
                )}
                {/* Invisible click zones to scrub directly to any ply */}
                {evalPoints.map((pt, idx) => {
                  const segW = 600 / Math.max(1, evalPoints.length - 1);
                  return (
                    <rect
                      key={pt.ply}
                      x={idx * segW - segW / 2}
                      y={0}
                      width={segW}
                      height={110}
                      fill="transparent"
                      className="cursor-pointer"
                      onClick={() => {
                        setAutoPlaying(false);
                        setPly(pt.ply);
                      }}
                    />
                  );
                })}
              </svg>
              </div>
            ) : (
              <div className="h-20 flex items-center justify-center rounded bg-[var(--surface-elevated)]/60 text-xs text-[var(--text-secondary)]">
                {analyzing
                  ? `${t.analyzing} ${progress.done}/${progress.total}...`
                  : isAr
                  ? 'انقر على "حلّل باستخدام ستوكفيش 19" لعرض منحنى التقييم الكامل.'
                  : 'Click "Analyze with Stockfish 19" to generate the live evaluation graph.'}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Review / AI Coach Tabs */}
        <aside className="flex flex-col gap-3 bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 h-full">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--surface-elevated)]">
            <button
              type="button"
              onClick={() => setSideTab('review')}
              className={`py-2 text-xs font-semibold rounded-md cursor-pointer ${
                sideTab === 'review' ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t.reviewTab}
            </button>
            <button
              type="button"
              onClick={() => setSideTab('coach')}
              className={`py-2 text-xs font-semibold rounded-md cursor-pointer ${
                sideTab === 'coach' ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t.coachTab}
            </button>
          </div>

          {sideTab === 'review' ? (
            <div className="flex flex-col gap-4">
              {/* Active Move Explanation */}
              {currentAnalyzed && (
                <div className="p-3 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num font-bold text-sm">
                      {currentAnalyzed.moveNumber}
                      {currentAnalyzed.color === 'w' ? '.' : '...'} {currentAnalyzed.san}
                    </span>
                    <span
                      className="text-xs font-bold"
                      style={{ color: CLASSIFICATION_META[currentAnalyzed.classification].color }}
                    >
                      {CLASSIFICATION_META[currentAnalyzed.classification].symbol}{' '}
                      {isAr
                        ? CLASSIFICATION_META[currentAnalyzed.classification].labelAr
                        : CLASSIFICATION_META[currentAnalyzed.classification].labelEn}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {isAr ? currentAnalyzed.explanationAr : currentAnalyzed.explanationEn}
                  </p>
                  {currentAnalyzed.bestMoveSan !== currentAnalyzed.san && (
                    <div className="text-xs font-mono-num text-[var(--accent-emerald)] pt-1">
                      {t.best}: {currentAnalyzed.bestMoveSan} ({formatEvalScore(currentAnalyzed.evalBefore)})
                    </div>
                  )}
                </div>
              )}

              {/* Accuracy Percentages & Phase Breakdown */}
              {analysis && (
                <div className="flex flex-col gap-3 pb-3 border-b border-[var(--border-subtle)]">
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="p-2.5 rounded-lg bg-[var(--surface-elevated)]">
                      <span className="text-xs text-[var(--text-secondary)]">{t.white} {t.accuracy}</span>
                      <div className="text-2xl font-display font-bold tabular-nums">{analysis.whiteAccuracy}%</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[var(--surface-elevated)]">
                      <span className="text-xs text-[var(--text-secondary)]">{t.black} {t.accuracy}</span>
                      <div className="text-2xl font-display font-bold tabular-nums">{analysis.blackAccuracy}%</div>
                    </div>
                  </div>

                  {/* Phase Accuracy Table */}
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    {(['opening', 'middlegame', 'endgame'] as const).map((ph) => (
                      <div key={ph} className="flex flex-col gap-0.5 py-1.5 rounded bg-[var(--surface-elevated)]/60">
                        <span className="text-[var(--text-secondary)]">{t[ph]}</span>
                        <span className="font-mono-num font-semibold">
                          {analysis.whitePhases[ph] !== null ? `${analysis.whitePhases[ph]}%` : '—'} /{' '}
                          {analysis.blackPhases[ph] !== null ? `${analysis.blackPhases[ph]}%` : '—'}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Classification Counts */}
                  <div className="grid grid-cols-1 gap-1 text-xs">
                    {ORDERED_CLASSES.map((cls) => {
                      const meta = CLASSIFICATION_META[cls];
                      const wc = analysis.whiteCounts[cls];
                      const bc = analysis.blackCounts[cls];
                      if (wc === 0 && bc === 0) return null;
                      return (
                        <div key={cls} className="flex items-center justify-between px-2 py-1 rounded hover:bg-[var(--surface-elevated)]/50">
                          <span className="font-medium flex items-center gap-2">
                            <span className="w-5 text-center font-bold" style={{ color: meta.color }}>
                              {meta.symbol}
                            </span>
                            {isAr ? meta.labelAr : meta.labelEn}
                          </span>
                          <span className="font-mono-num tabular-nums text-[var(--text-secondary)]">
                            {wc} · {bc}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {/* Key Moments Jump Strip (Best Move & Biggest Mistake) */}
                  {(analysis.bestMoveWhite || analysis.worstMoveWhite || analysis.bestMoveBlack || analysis.worstMoveBlack) && (
                    <div className="flex flex-col gap-1.5 pt-1">
                      <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{t.keyMoments}</span>
                      <div className="grid grid-cols-2 gap-1.5 text-xs">
                        {(activeGame.playerColor === 'b' ? analysis.bestMoveBlack : analysis.bestMoveWhite) && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = activeGame.playerColor === 'b' ? analysis.bestMoveBlack! : analysis.bestMoveWhite!;
                              setAutoPlaying(false);
                              setPly(target.ply);
                            }}
                            className="p-2 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--accent-emerald)]/15 text-start cursor-pointer transition-colors"
                          >
                            <div className="text-[10px] text-[var(--accent-emerald)] font-semibold">{t.bestMoveLabel}</div>
                            <div className="font-mono-num font-bold">
                              {(() => {
                                const m = activeGame.playerColor === 'b' ? analysis.bestMoveBlack! : analysis.bestMoveWhite!;
                                return `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}`;
                              })()}
                            </div>
                          </button>
                        )}
                        {(activeGame.playerColor === 'b' ? analysis.worstMoveBlack : analysis.worstMoveWhite) && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = activeGame.playerColor === 'b' ? analysis.worstMoveBlack! : analysis.worstMoveWhite!;
                              setAutoPlaying(false);
                              setPly(target.ply);
                            }}
                            className="p-2 rounded-lg bg-[var(--surface-elevated)] hover:bg-red-500/15 text-start cursor-pointer transition-colors"
                          >
                            <div className="text-[10px] text-red-400 font-semibold">{t.worstMoveLabel}</div>
                            <div className="font-mono-num font-bold">
                              {(() => {
                                const m = activeGame.playerColor === 'b' ? analysis.worstMoveBlack! : analysis.worstMoveWhite!;
                                return `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}`;
                              })()}
                            </div>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Scrollable Move-by-Move Table */}
              <div className="max-h-72 overflow-y-auto flex flex-col gap-1 font-mono-num text-xs">
                {activeGame.movesSan.map((san, idx) => {
                  const am = movesAnalyzed[idx];
                  const active = ply === idx + 1;
                  const meta = am ? CLASSIFICATION_META[am.classification] : null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setAutoPlaying(false);
                        setPly(idx + 1);
                      }}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-md text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--accent-emerald)]/20 text-[var(--text-primary)] font-bold'
                          : 'hover:bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-[var(--text-secondary)] w-7">
                          {Math.floor(idx / 2) + 1}
                          {idx % 2 === 0 ? '.' : '...'}
                        </span>
                        <span>{san}</span>
                      </span>
                      <span className="flex items-center gap-2.5">
                        {meta && (
                          <span className="font-bold" style={{ color: meta.color }}>
                            {meta.symbol}
                          </span>
                        )}
                        {am && (
                          <span className="text-[var(--text-secondary)] w-10 text-right">
                            {formatEvalScore(am.evalAfter)}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* AI CHESS COACH TAB */
            <div className="flex flex-col gap-3 flex-1">
              <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <img
                  src="/src/assets/images/avatar_coach_1797969249519.jpg"
                  alt="Grandmaster AI Coach"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold">{t.coachTitle}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">{t.coachSubtitle}</p>
                </div>
              </div>

              {!analysis ? (
                <div className="flex flex-col gap-3 py-6 text-center items-center">
                  <p className="text-xs text-[var(--text-secondary)] max-w-xs leading-relaxed">
                    {t.coachNeedAnalysis}
                  </p>
                  <button
                    type="button"
                    onClick={handleRunAnalysis}
                    disabled={analyzing}
                    className="px-4 py-2 rounded-md bg-[var(--accent-emerald)] text-white text-xs font-semibold cursor-pointer"
                  >
                    {analyzing ? `${t.analyzing} ${progress.done}/${progress.total}...` : t.runAnalysis}
                  </button>
                </div>
              ) : (
                <>
                  {/* Quick One-Click Coach Prompts */}
                  <div className="flex flex-wrap gap-1.5">
                    {[t.coachPromptLoss, t.coachPromptMistake, t.coachPromptWin, t.coachPromptImprove].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={coachLoading}
                        onClick={() => askCoach(prompt)}
                        className="px-2.5 py-1.5 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/60 text-xs font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>

                  {/* Conversation Area */}
                  <div className="flex-1 min-h-[220px] max-h-[340px] overflow-y-auto flex flex-col gap-2.5 p-2 rounded-lg bg-[var(--surface-elevated)]/50 border border-[var(--border-subtle)]">
                    {coachMessages.length === 0 && (
                      <p className="text-xs text-[var(--text-secondary)] p-2 leading-relaxed">
                        {isAr
                          ? `الدقة: الأبيض ${analysis.whiteAccuracy}%، الأسود ${analysis.blackAccuracy}%. اسألني أي سؤال عن أخطائك أو خططك القادمة.`
                          : `Accuracy: White ${analysis.whiteAccuracy}%, Black ${analysis.blackAccuracy}%. Tap a question above or type anything about this game.`}
                      </p>
                    )}
                    {coachMessages.map((msg, i) => (
                      <div
                        key={i}
                        className={`p-3 rounded-lg text-xs leading-relaxed whitespace-pre-wrap ${
                          msg.role === 'user'
                            ? 'bg-[var(--accent-emerald)] text-white self-end max-w-[88%]'
                            : 'bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-[var(--text-primary)] self-start max-w-[95%]'
                        }`}
                      >
                        {msg.text}
                      </div>
                    ))}
                    {coachLoading && (
                      <div className="text-xs text-[var(--text-secondary)] px-2">{t.thinking}</div>
                    )}
                    {coachError && (
                      <div className="p-2.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-400">
                        {coachError}
                      </div>
                    )}
                    <div ref={coachEndRef} />
                  </div>

                  {/* Input Form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      askCoach(coachInput);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={coachInput}
                      onChange={(e) => setCoachInput(e.target.value)}
                      placeholder={t.coachPlaceholder}
                      className="flex-1 h-10 px-3 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent-emerald)]"
                    />
                    <button
                      type="submit"
                      disabled={coachLoading || !coachInput.trim()}
                      aria-label={t.coachSend}
                      className="w-10 h-10 rounded-md bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
