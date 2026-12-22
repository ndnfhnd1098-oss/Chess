export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Language = 'en' | 'ar';
export type ColorMode = 'dark' | 'light';

export type BoardThemeId = 'walnut' | 'emerald' | 'slate' | 'marble' | 'ocean' | 'sandstone' | 'midnight' | 'rose' | 'custom';
export type PieceSetId =
  | 'staunton'
  | 'dragon'
  | 'medieval'
  | 'royal'
  | 'egyptian'
  | 'darkfantasy'
  | 'futuristic'
  | 'cartoon'
  | 'neo'
  | 'minimal'
  | 'wood';
export type SoundPackId = 'wood' | 'crisp' | 'soft';
export type LegalMoveStyle = 'dots' | 'rings' | 'off';
export type HighlightStyle = 'classic' | 'emerald' | 'amber' | 'sky';
export type BackgroundThemeId = 'forest' | 'midnight' | 'warm' | 'pure';

export type TimeControlCategory = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'unlimited';

export interface TimeControl {
  id: string;
  label: string;
  labelAr: string;
  category: TimeControlCategory;
  initialMs: number;
  incrementMs: number;
}

export type GameMode = 'ai' | 'local' | 'online';

export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface EngineScore {
  /** Centipawn score from White's perspective (positive = White better) */
  cp: number;
  /** Mate in N moves from White's perspective (positive = White mates, negative = Black mates) */
  mate?: number;
}

export interface EngineLine {
  uciMove: string;
  sanMove?: string;
  score: EngineScore;
  pv: string[];
  depth: number;
}

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: EngineScore;
  evalAfter: EngineScore;
  winChanceBefore: number;
  winChanceAfter: number;
  winChanceLoss: number;
  accuracy: number;
  classification: MoveClassification;
  bestMoveUci: string;
  bestMoveSan: string;
  bestLine: string[];
  phase: 'opening' | 'middlegame' | 'endgame';
  explanationEn: string;
  explanationAr: string;
}

export interface PhaseAccuracy {
  opening: number | null;
  middlegame: number | null;
  endgame: number | null;
}

export interface ClassificationCounts {
  brilliant: number;
  great: number;
  best: number;
  excellent: number;
  good: number;
  book: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
}

export interface GameAnalysis {
  gameId: string;
  engineName: string;
  depth: number;
  analyzedAt: number;
  whiteAccuracy: number;
  blackAccuracy: number;
  whitePhases: PhaseAccuracy;
  blackPhases: PhaseAccuracy;
  whiteCounts: ClassificationCounts;
  blackCounts: ClassificationCounts;
  moves: AnalyzedMove[];
  bestMoveWhite: AnalyzedMove | null;
  worstMoveWhite: AnalyzedMove | null;
  bestMoveBlack: AnalyzedMove | null;
  worstMoveBlack: AnalyzedMove | null;
  openingName?: string;
  eco?: string;
}

export interface SavedGame {
  id: string;
  whiteName: string;
  blackName: string;
  whiteElo: number;
  blackElo: number;
  playerColor: PieceColor | 'both';
  mode: GameMode;
  timeControlId: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  termination: string;
  pgn: string;
  movesSan: string[];
  movesUci: string[];
  initialFen?: string;
  finalFen: string;
  createdAt: number;
  isStudyGame?: boolean;
  aiLevel?: number;
  eloDelta?: number;
  analysis?: GameAnalysis;
}

export interface WeaknessExercise {
  id: string;
  gameId: string;
  fen: string;
  sideToMove: PieceColor;
  blunderSan: string;
  bestMoveUci: string;
  bestMoveSan: string;
  winChanceLoss: number;
  explanationEn: string;
  explanationAr: string;
  solved: boolean;
  createdAt: number;
}

export interface RatingPoint {
  date: number;
  elo: number;
  category: TimeControlCategory;
}

export interface PlayerProfile {
  id: string;
  name: string;
  elo: number;
  peakElo: number;
  bulletElo: number;
  blitzElo: number;
  rapidElo: number;
  classicalElo: number;
  wins: number;
  losses: number;
  draws: number;
  xp: number;
  level: number;
  streak: number;
  lastActiveDate: string;
  puzzlesSolved: number;
  checkmatesSolved: number;
  brilliantMoves: number;
  gamesAnalyzed: number;
  ratingHistory: RatingPoint[];
  unlockedAchievements: string[];
  dailyChallenges: {
    date: string;
    playGameDone: boolean;
    solvePuzzleDone: boolean;
    analyzeGameDone: boolean;
  };
}

export interface AppSettings {
  language: Language;
  colorMode: ColorMode;
  backgroundTheme: BackgroundThemeId;
  boardTheme: BoardThemeId;
  pieceSet: PieceSetId;
  whitePieceSet?: PieceSetId;
  blackPieceSet?: PieceSetId;
  syncPieceSets?: boolean;
  soundPack: SoundPackId;
  legalMoveStyle: LegalMoveStyle;
  highlightStyle: HighlightStyle;
  customLightSquare: string;
  customDarkSquare: string;
  soundEnabled: boolean;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  showEvalBar: boolean;
  animationSpeed: 'fast' | 'normal' | 'off';
  autoQueen: boolean;
}

export type OpeningCategory = 'open' | 'semi-open' | 'closed' | 'indian' | 'flank' | 'gambit';

export interface OpeningTrap {
  nameEn: string;
  nameAr: string;
  moves: string[];
  explanationEn: string;
  explanationAr: string;
}

export interface FamousOpeningGame {
  title: string;
  players: string;
  year: number;
  result: '1-0' | '0-1' | '1/2-1/2';
  moves: string[];
}

export interface OpeningNode {
  eco: string;
  name: string;
  nameAr: string;
  category?: OpeningCategory;
  moves: string[];
  descriptionEn: string;
  descriptionAr: string;
  planWhiteEn: string;
  planWhiteAr: string;
  planBlackEn: string;
  planBlackAr: string;
  strengthsEn?: string;
  strengthsAr?: string;
  weaknessesEn?: string;
  weaknessesAr?: string;
  trap?: OpeningTrap;
  famousGame?: FamousOpeningGame;
  level: 'beginner' | 'intermediate' | 'advanced';
  whiteWinPct: number;
  drawPct: number;
  blackWinPct: number;
}

export type PuzzleCategory =
  | 'daily'
  | 'weekly'
  | 'checkmate'
  | 'tactics'
  | 'defense'
  | 'endgame'
  | 'fork'
  | 'pin'
  | 'skewer'
  | 'discovered';

export interface ChessPuzzle {
  id: string;
  title: string;
  titleAr: string;
  category: PuzzleCategory;
  difficulty: 'easy' | 'medium' | 'hard';
  rating: number;
  fen: string;
  /** Exact legal UCI moves alternating player -> opponent -> player ... */
  solutionUci: string[];
  hintEn: string;
  hintAr: string;
  explanationEn: string;
  explanationAr: string;
  theme: string;
}

export interface AcademyLesson {
  id: string;
  stage: number;
  topic:
    | 'fundamentals'
    | 'openings'
    | 'middlegame'
    | 'endgame'
    | 'tactics'
    | 'pawns'
    | 'safety'
    | 'attack'
    | 'sacrifices'
    | 'calculation'
    | 'positional'
    | 'mastery';
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  explanationEn: string;
  explanationAr: string;
  takeawaysEn: string[];
  takeawaysAr: string[];
  demoFen: string;
  demoMovesSan: string[];
  exerciseFen: string;
  exerciseSolutionUci: string[];
  exercisePromptEn: string;
  exercisePromptAr: string;
  exerciseHintEn: string;
  exerciseHintAr: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  xpReward: number;
  requires: string[];
}

export interface SpacedRepetitionItem {
  puzzleId: string;
  intervalDays: number;
  ease: number;
  reps: number;
  nextDueAt: number;
  lastResult: 'pass' | 'fail';
}

export interface RepertoireEntry {
  id: string;
  eco: string;
  name: string;
  color: PieceColor;
  moves: string[];
  notes: string;
  createdAt: number;
}

export interface MasterGameGuess {
  id: string;
  titleEn: string;
  titleAr: string;
  white: string;
  black: string;
  year: number;
  event: string;
  result: '1-0' | '0-1' | '1/2-1/2';
  heroColor: PieceColor;
  movesSan: string[];
  /** Indices (0-based ply) where the player guesses the master's move */
  keyPlies: number[];
  notesEn: string;
  notesAr: string;
}

export interface DictionaryTerm {
  id: string;
  termEn: string;
  termAr: string;
  category: 'opening' | 'tactic' | 'strategy' | 'endgame' | 'rules';
  defEn: string;
  defAr: string;
}

export interface EndgamePreset {
  id: string;
  titleEn: string;
  titleAr: string;
  fen: string;
  objectiveEn: string;
  objectiveAr: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export interface AchievementDef {
  id: string;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  xpReward: number;
  icon: 'trophy' | 'flame' | 'brain' | 'target' | 'crown' | 'book' | 'zap' | 'shield' | 'award' | 'star';
}

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
  opacity?: number;
}

export type AppScreen =
  | 'home'
  | 'title'
  | 'play'
  | 'analysis'
  | 'training'
  | 'social'
  | 'profile';

export interface OnlinePlayerSummary {
  id: string;
  name: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  country: string;
  online?: boolean;
  isBotMaster?: boolean;
}

export interface TournamentSummary {
  id: string;
  name: string;
  nameAr: string;
  timeControlId: string;
  playersCount: number;
  maxPlayers: number;
  status: 'upcoming' | 'live' | 'completed';
  joinedPlayerIds: string[];
  startsInLabel: string;
  startsInLabelAr: string;
}

export interface AIProfile {
  id: string;
  name: string;
  nameAr: string;
  rating: number;
  skillLevel: number;
  depth: number;
  moveTimeMs: number;
  styleEn: string;
  styleAr: string;
}
