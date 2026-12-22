import { Chess } from 'chess.js';
import {
  AnalyzedMove,
  ClassificationCounts,
  EngineLine,
  EngineScore,
  GameAnalysis,
  MoveClassification,
  PhaseAccuracy,
  PieceColor,
  SavedGame,
} from './types';

/** Convert Stockfish centipawn/mate score (from White's POV) into White win percentage [0..100] */
export function scoreToWinChance(score: EngineScore): number {
  if (score.mate !== undefined && score.mate !== 0) {
    return score.mate > 0 ? 100 : 0;
  }
  const cp = Math.max(-1500, Math.min(1500, score.cp));
  // Lichess standard sigmoid coefficient (0.00368208)
  const raw = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  return Math.max(0, Math.min(100, raw));
}

/** Convert score from White's POV to the specified player's win percentage [0..100] */
export function playerWinChance(score: EngineScore, color: PieceColor): number {
  const whiteWin = scoreToWinChance(score);
  return color === 'w' ? whiteWin : 100 - whiteWin;
}

/** Format EngineScore nicely for UI (e.g. "+1.4", "-0.3", "M3", "-M2") */
export function formatEvalScore(score: EngineScore | undefined | null): string {
  if (!score) return '0.0';
  if (score.mate !== undefined && score.mate !== 0) {
    return score.mate > 0 ? `M${score.mate}` : `-M${Math.abs(score.mate)}`;
  }
  const pawns = score.cp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

/** Lichess-style per-move accuracy percentage from win chance drop [0..100] */
export function computeMoveAccuracy(winChanceLoss: number): number {
  const loss = Math.max(0, winChanceLoss);
  const raw = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

/** Determine material count on board for game phase detection */
export function countNonPawnMaterial(fen: string): number {
  const boardPart = fen.split(' ')[0];
  let total = 0;
  for (const ch of boardPart) {
    switch (ch.toLowerCase()) {
      case 'q':
        total += 9;
        break;
      case 'r':
        total += 5;
        break;
      case 'b':
      case 'n':
        total += 3;
        break;
    }
  }
  return total;
}

export function detectGamePhase(fen: string, moveNumber: number): 'opening' | 'middlegame' | 'endgame' {
  const material = countNonPawnMaterial(fen);
  if (material <= 24 || (material <= 30 && moveNumber >= 32)) {
    return 'endgame';
  }
  if (moveNumber <= 12 && material >= 48) {
    return 'opening';
  }
  return 'middlegame';
}

/** Check if a move represents a piece sacrifice (material drops immediately after the move) */
function isMaterialSacrifice(fenBefore: string, uciMove: string, color: PieceColor): boolean {
  try {
    const c = new Chess(fenBefore);
    const from = uciMove.slice(0, 2);
    const to = uciMove.slice(2, 4);
    const promo = uciMove[4] as 'q' | 'r' | 'b' | 'n' | undefined;
    const moved = c.get(from as Parameters<Chess['get']>[0]);
    if (!moved || moved.type === 'p' || moved.type === 'k') return false;
    const captured = c.get(to as Parameters<Chess['get']>[0]);
    const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    const movedVal = values[moved.type] ?? 0;
    const capturedVal = captured ? values[captured.type] ?? 0 : 0;
    const moveRes = c.move({ from, to, promotion: promo });
    if (!moveRes) return false;
    // Check if the moved piece is now attacked by a lower-valued piece or undefended
    const attackers = c.attackers(to as Parameters<Chess['attackers']>[0], color === 'w' ? 'b' : 'w');
    const defenders = c.attackers(to as Parameters<Chess['attackers']>[0], color);
    if (attackers.length === 0) return false;
    const hasLowerAttacker = attackers.some((sq) => {
      const p = c.get(sq);
      return p && (values[p.type] ?? 0) < movedVal;
    });
    return (movedVal > capturedVal && defenders.length === 0) || (hasLowerAttacker && movedVal - capturedVal >= 2);
  } catch {
    return false;
  }
}

export function classifyMove(params: {
  playedUci: string;
  bestLine: EngineLine | null;
  secondLine: EngineLine | null;
  evalBefore: EngineScore;
  evalAfter: EngineScore;
  color: PieceColor;
  isBookMove: boolean;
  fenBefore: string;
}): {
  classification: MoveClassification;
  winChanceBefore: number;
  winChanceAfter: number;
  winChanceLoss: number;
  accuracy: number;
} {
  const { playedUci, bestLine, secondLine, evalBefore, evalAfter, color, isBookMove, fenBefore } = params;

  const winChanceBefore = playerWinChance(evalBefore, color);
  const winChanceAfter = playerWinChance(evalAfter, color);
  const winChanceLoss = Math.max(0, winChanceBefore - winChanceAfter);
  const accuracy = computeMoveAccuracy(winChanceLoss);

  if (isBookMove) {
    return {
      classification: 'book',
      winChanceBefore,
      winChanceAfter,
      winChanceLoss,
      accuracy: Math.max(92, accuracy),
    };
  }

  const isTopMove = bestLine ? playedUci.slice(0, 4) === bestLine.uciMove.slice(0, 4) && playedUci === bestLine.uciMove : false;

  // Brilliant: top/near-top move, real sacrifice, keeps position strong (>= -0.5 or clearly winning)
  if (
    (isTopMove || winChanceLoss <= 1.2) &&
    isMaterialSacrifice(fenBefore, playedUci, color) &&
    winChanceAfter >= 48 &&
    winChanceBefore <= 95
  ) {
    return {
      classification: 'brilliant',
      winChanceBefore,
      winChanceAfter,
      winChanceLoss,
      accuracy: 100,
    };
  }

  // Great: only winning/holding move when 2nd best is much worse (>= 14% win chance gap)
  if (bestLine && secondLine && (isTopMove || winChanceLoss <= 1.5)) {
    const firstWin = playerWinChance(bestLine.score, color);
    const secondWin = playerWinChance(secondLine.score, color);
    if (firstWin - secondWin >= 14 && firstWin >= 45) {
      return {
        classification: 'great',
        winChanceBefore,
        winChanceAfter,
        winChanceLoss,
        accuracy: Math.max(96, accuracy),
      };
    }
  }

  if (isTopMove || winChanceLoss <= 1.0) {
    return { classification: 'best', winChanceBefore, winChanceAfter, winChanceLoss, accuracy: Math.max(95, accuracy) };
  }
  if (winChanceLoss <= 3.5) {
    return { classification: 'excellent', winChanceBefore, winChanceAfter, winChanceLoss, accuracy };
  }
  if (winChanceLoss <= 7.5) {
    return { classification: 'good', winChanceBefore, winChanceAfter, winChanceLoss, accuracy };
  }
  if (winChanceLoss <= 13.0) {
    return { classification: 'inaccuracy', winChanceBefore, winChanceAfter, winChanceLoss, accuracy };
  }
  if (winChanceLoss <= 22.0) {
    return { classification: 'mistake', winChanceBefore, winChanceAfter, winChanceLoss, accuracy };
  }
  return { classification: 'blunder', winChanceBefore, winChanceAfter, winChanceLoss, accuracy };
}

export function buildMoveExplanation(
  classification: MoveClassification,
  san: string,
  bestSan: string,
  evalBefore: EngineScore,
  evalAfter: EngineScore,
  color: PieceColor
): { en: string; ar: string } {
  const beforeStr = formatEvalScore(evalBefore);
  const afterStr = formatEvalScore(evalAfter);
  const playerLabelEn = color === 'w' ? 'White' : 'Black';
  const playerLabelAr = color === 'w' ? 'الأبيض' : 'الأسود';

  switch (classification) {
    case 'brilliant':
      return {
        en: `${san} is a brilliant sacrifice that keeps ${playerLabelEn} in complete control (${afterStr}).`,
        ar: `${san} تضحية بارعة تحافظ على سيطرة ${playerLabelAr} الكاملة (${afterStr}).`,
      };
    case 'great':
      return {
        en: `${san} is the only strong move here — any alternative drops sharply (${afterStr}).`,
        ar: `${san} هي النقلة القوية الوحيدة هنا — أي بديل آخر يضعف الموقف بشكل حاد (${afterStr}).`,
      };
    case 'book':
      return {
        en: `${san} follows established opening theory.`,
        ar: `${san} نقلة نظرية معتمدة في الافتتاح.`,
      };
    case 'best':
      return {
        en: `${san} matches Stockfish's top choice (${afterStr}).`,
        ar: `${san} تطابق أفضل اختيار لمحرك ستوكفيش (${afterStr}).`,
      };
    case 'excellent':
      return {
        en: `${san} is an excellent continuation, nearly matching ${bestSan} (${afterStr}).`,
        ar: `${san} نقلة ممتازة تقارب قوة ${bestSan} (${afterStr}).`,
      };
    case 'good':
      return {
        en: `${san} is a solid move, though ${bestSan} was slightly stronger.`,
        ar: `${san} نقلة جيدة، لكن ${bestSan} كانت أقوى قليلاً.`,
      };
    case 'inaccuracy':
      return {
        en: `${san} is an inaccuracy (${beforeStr} → ${afterStr}). ${bestSan} maintained better pressure.`,
        ar: `${san} نقلة غير دقيقة (${beforeStr} → ${afterStr}). كانت ${bestSan} تحافظ على ضغط أفضل.`,
      };
    case 'mistake':
      return {
        en: `${san} is a mistake (${beforeStr} → ${afterStr}). Playing ${bestSan} was significantly better.`,
        ar: `${san} خطأ (${beforeStr} → ${afterStr}). لعب ${bestSan} كان أفضل بكثير.`,
      };
    case 'blunder':
      return {
        en: `${san} is a critical blunder (${beforeStr} → ${afterStr}). ${bestSan} was required to save the position.`,
        ar: `${san} خطأ فادح (${beforeStr} → ${afterStr}). كانت ${bestSan} ضرورية لإنقاذ الموقف.`,
      };
  }
}

export function createEmptyCounts(): ClassificationCounts {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

function meanOrNull(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
}

export function summarizeGameAnalysis(
  gameId: string,
  moves: AnalyzedMove[],
  depth: number,
  opening?: { name: string; eco: string }
): GameAnalysis {
  const whiteCounts = createEmptyCounts();
  const blackCounts = createEmptyCounts();
  const wAcc: number[] = [];
  const bAcc: number[] = [];
  const wPhase: Record<'opening' | 'middlegame' | 'endgame', number[]> = { opening: [], middlegame: [], endgame: [] };
  const bPhase: Record<'opening' | 'middlegame' | 'endgame', number[]> = { opening: [], middlegame: [], endgame: [] };

  let bestMoveWhite: AnalyzedMove | null = null;
  let worstMoveWhite: AnalyzedMove | null = null;
  let bestMoveBlack: AnalyzedMove | null = null;
  let worstMoveBlack: AnalyzedMove | null = null;

  const rank: Record<MoveClassification, number> = {
    brilliant: 9,
    great: 8,
    best: 7,
    excellent: 6,
    good: 5,
    book: 4,
    inaccuracy: 3,
    mistake: 2,
    blunder: 1,
  };

  for (const m of moves) {
    if (m.color === 'w') {
      whiteCounts[m.classification]++;
      wAcc.push(m.accuracy);
      wPhase[m.phase].push(m.accuracy);
      if (!bestMoveWhite || rank[m.classification] > rank[bestMoveWhite.classification] || (rank[m.classification] === rank[bestMoveWhite.classification] && m.accuracy > bestMoveWhite.accuracy)) {
        bestMoveWhite = m;
      }
      if (!worstMoveWhite || m.winChanceLoss > worstMoveWhite.winChanceLoss) {
        worstMoveWhite = m;
      }
    } else {
      blackCounts[m.classification]++;
      bAcc.push(m.accuracy);
      bPhase[m.phase].push(m.accuracy);
      if (!bestMoveBlack || rank[m.classification] > rank[bestMoveBlack.classification] || (rank[m.classification] === rank[bestMoveBlack.classification] && m.accuracy > bestMoveBlack.accuracy)) {
        bestMoveBlack = m;
      }
      if (!worstMoveBlack || m.winChanceLoss > worstMoveBlack.winChanceLoss) {
        worstMoveBlack = m;
      }
    }
  }

  const whitePhases: PhaseAccuracy = {
    opening: meanOrNull(wPhase.opening),
    middlegame: meanOrNull(wPhase.middlegame),
    endgame: meanOrNull(wPhase.endgame),
  };
  const blackPhases: PhaseAccuracy = {
    opening: meanOrNull(bPhase.opening),
    middlegame: meanOrNull(bPhase.middlegame),
    endgame: meanOrNull(bPhase.endgame),
  };

  return {
    gameId,
    engineName: 'Stockfish 19 Lite',
    depth,
    analyzedAt: Date.now(),
    whiteAccuracy: meanOrNull(wAcc) ?? 100,
    blackAccuracy: meanOrNull(bAcc) ?? 100,
    whitePhases,
    blackPhases,
    whiteCounts,
    blackCounts,
    moves,
    bestMoveWhite,
    worstMoveWhite,
    bestMoveBlack,
    worstMoveBlack,
    openingName: opening?.name,
    eco: opening?.eco,
  };
}

/** Standard Elo update using dynamic K-factor (32 for new/sub-1600, 24 mid, 16 strong) */
export function computeEloDelta(playerElo: number, opponentElo: number, score: 1 | 0.5 | 0): number {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const k = playerElo < 1600 ? 32 : playerElo < 2100 ? 24 : 16;
  return Math.round(k * (score - expected));
}

export function uciToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return '';
  try {
    const c = new Chess(fen);
    const move = c.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
    });
    return move ? move.san : uci;
  } catch {
    return uci;
  }
}

export const CLASSIFICATION_META: Record<
  MoveClassification,
  { symbol: string; color: string; bg: string; labelEn: string; labelAr: string }
> = {
  brilliant: { symbol: '!!', color: '#1baca6', bg: 'rgba(27,172,166,0.16)', labelEn: 'Brilliant', labelAr: 'بارعة' },
  great: { symbol: '!', color: '#5c8bb0', bg: 'rgba(92,139,176,0.16)', labelEn: 'Great', labelAr: 'عظيمة' },
  best: { symbol: '★', color: '#4d9b58', bg: 'rgba(77,155,88,0.16)', labelEn: 'Best', labelAr: 'الأفضل' },
  excellent: { symbol: '◎', color: '#6ba854', bg: 'rgba(107,168,84,0.14)', labelEn: 'Excellent', labelAr: 'ممتازة' },
  good: { symbol: '✓', color: '#8ca97a', bg: 'rgba(140,169,122,0.14)', labelEn: 'Good', labelAr: 'جيدة' },
  book: { symbol: 'B', color: '#a88965', bg: 'rgba(168,137,101,0.16)', labelEn: 'Book', labelAr: 'نظرية' },
  inaccuracy: { symbol: '?!', color: '#d9a441', bg: 'rgba(217,164,65,0.18)', labelEn: 'Inaccuracy', labelAr: 'غير دقيقة' },
  mistake: { symbol: '?', color: '#d97a3a', bg: 'rgba(217,122,58,0.18)', labelEn: 'Mistake', labelAr: 'خطأ' },
  blunder: { symbol: '??', color: '#c9433d', bg: 'rgba(201,67,61,0.2)', labelEn: 'Blunder', labelAr: 'خطأ فادح' },
};

const DEFAULT_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/**
 * Determine the starting FEN for a SavedGame by checking explicit initialFen,
 * then any [FEN "..."] PGN header (for games saved before initialFen existed),
 * and falling back to the standard chess starting position.
 */
export function resolveGameStartFen(game: Pick<SavedGame, 'initialFen' | 'pgn'> | null | undefined): string {
  const candidates: Array<string | undefined> = [game?.initialFen];
  if (game?.pgn) {
    const match = game.pgn.match(/\[FEN\s+"([^"]+)"\]/);
    if (match?.[1]) candidates.push(match[1]);
  }
  for (const fen of candidates) {
    if (!fen) continue;
    try {
      return new Chess(fen).fen();
    } catch {
      // ignore invalid FEN candidate
    }
  }
  return DEFAULT_START_FEN;
}

export interface TimelineEntry {
  fen: string;
  lastMove: { from: string; to: string } | null;
  san: string;
}

/**
 * Safely build a replay timeline from a SavedGame without throwing on
 * custom starting positions, legacy games, or malformed SAN entries.
 */
export function buildSafeGameTimeline(
  game: Pick<SavedGame, 'initialFen' | 'pgn' | 'movesSan' | 'movesUci'> | null | undefined
): TimelineEntry[] {
  const startFen = resolveGameStartFen(game);
  if (!game) {
    return [{ fen: startFen, lastMove: null, san: '' }];
  }

  let chess: Chess;
  try {
    chess = new Chess(startFen);
  } catch {
    chess = new Chess();
  }

  const out: TimelineEntry[] = [{ fen: chess.fen(), lastMove: null, san: '' }];
  const sanList = Array.isArray(game.movesSan) ? game.movesSan : [];
  const uciList = Array.isArray(game.movesUci) ? game.movesUci : [];

  for (let i = 0; i < sanList.length; i++) {
    const san = sanList[i];
    let mv = null;
    if (san) {
      try {
        mv = chess.move(san);
      } catch {
        mv = null;
      }
    }
    if (!mv) {
      const uci = uciList[i];
      if (uci && uci.length >= 4) {
        try {
          mv = chess.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci[4] as 'q' | 'r' | 'b' | 'n' | undefined,
          });
        } catch {
          mv = null;
        }
      }
    }
    if (!mv) break;
    out.push({ fen: chess.fen(), lastMove: { from: mv.from, to: mv.to }, san: mv.san });
  }

  return out;
}

