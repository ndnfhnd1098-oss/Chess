import { Chess } from 'chess.js';
import {
  AppSettings,
  PlayerProfile,
  RepertoireEntry,
  SavedGame,
  SpacedRepetitionItem,
  WeaknessExercise,
} from './types';

const KEYS = {
  profile: 'chess_ai_profile_v1',
  games: 'chess_ai_games_v1',
  settings: 'chess_ai_settings_v1',
  solvedPuzzles: 'chess_ai_solved_puzzles_v1',
  weaknesses: 'chess_ai_weaknesses_v1',
  repertoire: 'chess_ai_repertoire_v1',
  completedLessons: 'chess_ai_lessons_v1',
  spacedRepetition: 'chess_ai_srs_v1',
  learningMeta: 'chess_ai_learning_meta_v1',
};

export interface LearningMeta {
  puzzleRushBest: number;
  blindfoldSolved: number;
  guessMasterCorrect: number;
  guessMasterTotal: number;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultSettings(): AppSettings {
  return {
    language: 'en',
    colorMode: 'dark',
    backgroundTheme: 'forest',
    boardTheme: 'emerald',
    pieceSet: 'staunton',
    whitePieceSet: 'staunton',
    blackPieceSet: 'staunton',
    syncPieceSets: true,
    soundPack: 'wood',
    legalMoveStyle: 'dots',
    highlightStyle: 'classic',
    customLightSquare: '#ebd7b9',
    customDarkSquare: '#586975',
    soundEnabled: true,
    showCoordinates: true,
    showLegalMoves: true,
    showEvalBar: true,
    animationSpeed: 'normal',
    autoQueen: true,
  };
}

export function createDefaultProfile(): PlayerProfile {
  const id = `player_${Math.random().toString(36).slice(2, 10)}`;
  const now = Date.now();
  return {
    id,
    name: 'Player',
    elo: 1200,
    peakElo: 1200,
    bulletElo: 1200,
    blitzElo: 1200,
    rapidElo: 1200,
    classicalElo: 1200,
    wins: 0,
    losses: 0,
    draws: 0,
    xp: 0,
    level: 1,
    streak: 1,
    lastActiveDate: todayKey(),
    puzzlesSolved: 0,
    checkmatesSolved: 0,
    brilliantMoves: 0,
    gamesAnalyzed: 0,
    ratingHistory: [{ date: now, elo: 1200, category: 'rapid' }],
    unlockedAchievements: [],
    dailyChallenges: {
      date: todayKey(),
      playGameDone: false,
      solvePuzzleDone: false,
      analyzeGameDone: false,
    },
  };
}

/**
 * Two genuine classic master games included strictly for Study & Replay.
 * Clearly flagged with isStudyGame: true.
 */
function buildStudyGame(
  id: string,
  whiteName: string,
  blackName: string,
  whiteElo: number,
  blackElo: number,
  result: '1-0' | '0-1',
  movesSan: string[],
  termination: string
): SavedGame {
  const c = new Chess();
  const movesUci: string[] = [];
  for (const san of movesSan) {
    const m = c.move(san);
    if (m) movesUci.push(`${m.from}${m.to}${m.promotion ?? ''}`);
  }
  return {
    id,
    whiteName,
    blackName,
    whiteElo,
    blackElo,
    playerColor: 'w',
    mode: 'local',
    timeControlId: 'rapid-10-0',
    result,
    termination,
    pgn: c.pgn(),
    movesSan,
    movesUci,
    finalFen: c.fen(),
    createdAt: Date.now() - 86_400_000,
    isStudyGame: true,
  };
}

export function getSeedStudyGames(): SavedGame[] {
  return [
    buildStudyGame(
      'study-opera-game',
      'Paul Morphy',
      'Duke Karl & Count Isouard',
      2680,
      1950,
      '1-0',
      [
        'e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5',
        'Bc4', 'Nf6', 'Qb3', 'Qe7', 'Nc3', 'c6', 'Bg5', 'b5', 'Nxb5', 'cxb5',
        'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8', 'Rxd7', 'Rxd7', 'Rd1', 'Qe6',
        'Bxd7+', 'Nxd7', 'Qb8+', 'Nxb8', 'Rd8#',
      ],
      'Checkmate (Paris Opera, 1858)'
    ),
    buildStudyGame(
      'study-legal-mate',
      'Sire de Légal',
      'Saint Brie',
      2200,
      1700,
      '1-0',
      [
        'e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6', 'Nxe5', 'Bxd1',
        'Bxf7+', 'Ke7', 'Nd5#',
      ],
      'Checkmate (Légal Trap, 1750)'
    ),
  ];
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadSettings(): AppSettings {
  const defaults = createDefaultSettings();
  if (typeof window === 'undefined') return defaults;
  return { ...defaults, ...safeParse<Partial<AppSettings>>(window.localStorage.getItem(KEYS.settings), {}) };
}

export function saveSettings(settings: AppSettings) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.settings, JSON.stringify(settings));
}

export function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  const stored = safeParse<PlayerProfile | null>(window.localStorage.getItem(KEYS.profile), null);
  if (!stored) {
    const fresh = createDefaultProfile();
    saveProfile(fresh);
    return fresh;
  }
  const today = todayKey();
  if (stored.dailyChallenges?.date !== today) {
    stored.dailyChallenges = {
      date: today,
      playGameDone: false,
      solvePuzzleDone: false,
      analyzeGameDone: false,
    };
  }
  if (stored.lastActiveDate !== today) {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    stored.streak = stored.lastActiveDate === yesterday ? stored.streak + 1 : 1;
    stored.lastActiveDate = today;
  }
  return stored;
}

export function saveProfile(profile: PlayerProfile) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.profile, JSON.stringify(profile));
}

export function loadGames(): SavedGame[] {
  if (typeof window === 'undefined') return getSeedStudyGames();
  const stored = safeParse<SavedGame[] | null>(window.localStorage.getItem(KEYS.games), null);
  if (!stored || stored.length === 0) {
    const seed = getSeedStudyGames();
    saveGames(seed);
    return seed;
  }
  return stored;
}

export function saveGames(games: SavedGame[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.games, JSON.stringify(games.slice(0, 80)));
}

export function loadSolvedPuzzles(): string[] {
  if (typeof window === 'undefined') return [];
  return safeParse<string[]>(window.localStorage.getItem(KEYS.solvedPuzzles), []);
}

export function saveSolvedPuzzles(ids: string[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.solvedPuzzles, JSON.stringify(Array.from(new Set(ids))));
}

export function loadWeaknesses(): WeaknessExercise[] {
  if (typeof window === 'undefined') return [];
  return safeParse<WeaknessExercise[]>(window.localStorage.getItem(KEYS.weaknesses), []);
}

export function saveWeaknesses(items: WeaknessExercise[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.weaknesses, JSON.stringify(items.slice(0, 50)));
}

export function loadRepertoire(): RepertoireEntry[] {
  if (typeof window === 'undefined') return [];
  return safeParse<RepertoireEntry[]>(window.localStorage.getItem(KEYS.repertoire), []);
}

export function saveRepertoire(entries: RepertoireEntry[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.repertoire, JSON.stringify(entries.slice(0, 60)));
}

export function loadCompletedLessons(): string[] {
  if (typeof window === 'undefined') return [];
  return safeParse<string[]>(window.localStorage.getItem(KEYS.completedLessons), []);
}

export function saveCompletedLessons(ids: string[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.completedLessons, JSON.stringify(Array.from(new Set(ids))));
}

export function loadSpacedRepetition(): SpacedRepetitionItem[] {
  if (typeof window === 'undefined') return [];
  return safeParse<SpacedRepetitionItem[]>(window.localStorage.getItem(KEYS.spacedRepetition), []);
}

export function saveSpacedRepetition(items: SpacedRepetitionItem[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.spacedRepetition, JSON.stringify(items.slice(0, 100)));
}

export function loadLearningMeta(): LearningMeta {
  const def: LearningMeta = {
    puzzleRushBest: 0,
    blindfoldSolved: 0,
    guessMasterCorrect: 0,
    guessMasterTotal: 0,
  };
  if (typeof window === 'undefined') return def;
  return { ...def, ...safeParse<Partial<LearningMeta>>(window.localStorage.getItem(KEYS.learningMeta), {}) };
}

export function saveLearningMeta(meta: LearningMeta) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.learningMeta, JSON.stringify(meta));
}

export function resetAllLocalData() {
  if (typeof window === 'undefined') return;
  Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
}
