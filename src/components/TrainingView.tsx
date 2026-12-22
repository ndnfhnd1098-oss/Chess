import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRight, CheckCircle2, Flame, Lightbulb, RotateCcw } from 'lucide-react';
import { PUZZLES, getDailyPuzzle, getWeeklyPuzzle } from '../game/puzzles';
import { chessAudio } from '../game/sound';
import { getCopy } from '../i18n/translations';
import {
  AcademyLesson,
  AppSettings,
  BoardArrow,
  PieceType,
  PlayerProfile,
  PuzzleCategory,
  RepertoireEntry,
  SpacedRepetitionItem,
  WeaknessExercise,
} from '../game/types';
import { ChessBoard } from './ChessBoard';
import { AcademyTab } from './training/AcademyTab';
import { AiTutorTab } from './training/AiTutorTab';
import { ExtraToolsTab } from './training/ExtraToolsTab';
import { OpeningLibraryTab } from './training/OpeningLibraryTab';

interface TrainingViewProps {
  settings: AppSettings;
  profile: PlayerProfile;
  solvedPuzzleIds: string[];
  weaknesses: WeaknessExercise[];
  repertoire: RepertoireEntry[];
  completedLessons: string[];
  spacedRepetition: SpacedRepetitionItem[];
  puzzleRushBest: number;
  onPuzzleSolved: (puzzleId: string, category: PuzzleCategory) => void;
  onPuzzleAttempt: (puzzleId: string, passed: boolean) => void;
  onPuzzleRushBest: (score: number) => void;
  onWeaknessSolved: (id: string) => void;
  onSaveRepertoire: (entry: RepertoireEntry) => void;
  onRemoveRepertoire: (id: string) => void;
  onCompleteLesson: (lesson: AcademyLesson) => void;
  onMasterGuessResult: (correct: boolean) => void;
  onBlindfoldSolved: () => void;
  initialTab?: 'puzzles' | 'openings' | 'academy' | 'tutor' | 'tools';
  initialPuzzleFilter?: PuzzleFilter;
  initialTool?: 'guess' | 'blindfold' | 'tablebase' | 'dictionary';
  navTick?: number;
  onPracticeFen: (fen: string) => void;
}

export type TrainingMainTab = 'puzzles' | 'openings' | 'academy' | 'tutor' | 'tools';
type MainTab = TrainingMainTab;
type PuzzleFilter =
  | 'all'
  | 'daily'
  | 'weekly'
  | 'checkmate'
  | 'fork'
  | 'pin'
  | 'skewer'
  | 'discovered'
  | 'defense'
  | 'endgame'
  | 'srs'
  | 'weaknesses'
  | 'rush';

export function TrainingView({
  settings,
  profile,
  solvedPuzzleIds,
  weaknesses,
  repertoire,
  completedLessons,
  spacedRepetition,
  puzzleRushBest,
  onPuzzleSolved,
  onPuzzleAttempt,
  onPuzzleRushBest,
  onWeaknessSolved,
  onSaveRepertoire,
  onRemoveRepertoire,
  onCompleteLesson,
  onMasterGuessResult,
  onBlindfoldSolved,
  initialTab,
  initialPuzzleFilter,
  initialTool,
  navTick,
  onPracticeFen,
}: TrainingViewProps) {
  const t = getCopy(settings.language);
  const isAr = settings.language === 'ar';

  const [mainTab, setMainTab] = useState<MainTab>(initialTab ?? 'puzzles');
  const [pFilter, setPFilter] = useState<PuzzleFilter>(initialPuzzleFilter ?? 'all');

  useEffect(() => {
    if (initialTab) setMainTab(initialTab);
    if (initialPuzzleFilter) {
      setPFilter(initialPuzzleFilter);
      setPuzzleIdx(0);
      setStepIdx(0);
      setFenOverride(null);
      setFeedback({ kind: 'idle', text: '' });
      setShowHint(false);
    }
  }, [initialTab, initialPuzzleFilter, navTick]);
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [fenOverride, setFenOverride] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'idle' | 'ok' | 'err' | 'done'; text: string }>({
    kind: 'idle',
    text: '',
  });
  const [showHint, setShowHint] = useState(false);
  const [weakIdx, setWeakIdx] = useState(0);

  // Puzzle Rush State (3-min / 3-strikes)
  const [rushActive, setRushActive] = useState(false);
  const [rushScore, setRushScore] = useState(0);
  const [rushStrikes, setRushStrikes] = useState(0);
  const [rushSecLeft, setRushSecLeft] = useState(180);

  useEffect(() => {
    if (!rushActive) return;
    if (rushSecLeft <= 0 || rushStrikes >= 3) {
      setRushActive(false);
      onPuzzleRushBest(rushScore);
      return;
    }
    const timer = window.setInterval(() => setRushSecLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [rushActive, rushSecLeft, rushStrikes, rushScore, onPuzzleRushBest]);

  const dailyPuzzle = useMemo(() => getDailyPuzzle(), []);
  const weeklyPuzzle = useMemo(() => getWeeklyPuzzle(), []);

  const dueSrsIds = useMemo(() => {
    const now = Date.now();
    return spacedRepetition.filter((item) => item.nextDueAt <= now || item.lastResult === 'fail').map((i) => i.puzzleId);
  }, [spacedRepetition]);

  const filteredPuzzles = useMemo(() => {
    if (pFilter === 'all' || pFilter === 'rush') return PUZZLES;
    if (pFilter === 'daily') return [dailyPuzzle, ...PUZZLES.filter((p) => p.category === 'daily' && p.id !== dailyPuzzle.id)];
    if (pFilter === 'weekly') return [weeklyPuzzle, ...PUZZLES.filter((p) => p.category === 'weekly' && p.id !== weeklyPuzzle.id)];
    if (pFilter === 'srs') {
      const subset = PUZZLES.filter((p) => dueSrsIds.includes(p.id));
      return subset.length > 0 ? subset : PUZZLES.slice(0, 6);
    }
    if (pFilter === 'weaknesses') return [];
    return PUZZLES.filter((p) => p.category === pFilter);
  }, [pFilter, dailyPuzzle, weeklyPuzzle, dueSrsIds]);

  const activePuzzle = filteredPuzzles[puzzleIdx % Math.max(1, filteredPuzzles.length)] ?? PUZZLES[0];
  const activeWeakness = weaknesses[weakIdx % Math.max(1, weaknesses.length)] ?? null;

  const currentBoardFen =
    pFilter === 'weaknesses' ? fenOverride ?? activeWeakness?.fen ?? new Chess().fen() : fenOverride ?? activePuzzle.fen;

  const resetPuzzleState = (nextIdx?: number) => {
    if (typeof nextIdx === 'number') setPuzzleIdx(nextIdx);
    setStepIdx(0);
    setFenOverride(null);
    setShowHint(false);
    setFeedback({ kind: 'idle', text: '' });
  };

  const switchFilter = (next: PuzzleFilter) => {
    setPFilter(next);
    setRushActive(next === 'rush');
    if (next === 'rush') {
      setRushScore(0);
      setRushStrikes(0);
      setRushSecLeft(180);
    }
    resetPuzzleState(0);
  };

  const handlePuzzleMove = (move: { from: string; to: string; promotion?: PieceType }) => {
    if (feedback.kind === 'done' && pFilter !== 'rush') return false;
    const expected = activePuzzle.solutionUci[stepIdx];
    const uci = `${move.from}${move.to}${move.promotion ?? ''}`;

    const c = new Chess(currentBoardFen);
    let mv;
    try {
      mv = c.move({ from: move.from, to: move.to, promotion: move.promotion });
    } catch {
      return false;
    }
    if (!mv) return false;

    const matches =
      uci === expected ||
      (expected.length === 4 && uci.startsWith(expected)) ||
      (c.isCheckmate() && activePuzzle.solutionUci.length === 1);

    if (!matches) {
      chessAudio.playIllegal();
      onPuzzleAttempt(activePuzzle.id, false);
      if (pFilter === 'rush' && rushActive) {
        const nextStrikes = rushStrikes + 1;
        setRushStrikes(nextStrikes);
        if (nextStrikes >= 3) {
          setRushActive(false);
          onPuzzleRushBest(rushScore);
        }
        setFeedback({ kind: 'err', text: isAr ? `خطأ! (${nextStrikes}/3)` : `Wrong move! (${nextStrikes}/3 strikes)` });
      } else {
        setFeedback({ kind: 'err', text: t.tryAgain });
      }
      return false;
    }

    setFenOverride(c.fen());
    if (stepIdx + 1 >= activePuzzle.solutionUci.length) {
      chessAudio.playVictory();
      onPuzzleSolved(activePuzzle.id, activePuzzle.category);
      onPuzzleAttempt(activePuzzle.id, true);

      if (pFilter === 'rush' && rushActive) {
        const nextScore = rushScore + 1;
        setRushScore(nextScore);
        onPuzzleRushBest(nextScore);
        window.setTimeout(() => resetPuzzleState((puzzleIdx + 1) % PUZZLES.length), 320);
        return true;
      }

      setFeedback({
        kind: 'done',
        text: isAr ? activePuzzle.explanationAr : activePuzzle.explanationEn,
      });
      return true;
    }

    chessAudio.playMove();
    setFeedback({ kind: 'ok', text: t.correctMove });
    const replyUci = activePuzzle.solutionUci[stepIdx + 1];
    window.setTimeout(() => {
      const c2 = new Chess(c.fen());
      const rMove = c2.move({
        from: replyUci.slice(0, 2),
        to: replyUci.slice(2, 4),
        promotion: replyUci[4] as PieceType | undefined,
      });
      if (rMove) {
        setFenOverride(c2.fen());
        setStepIdx(stepIdx + 2);
        chessAudio.playMove();
      }
    }, 350);
    return true;
  };

  const handleWeaknessMove = (move: { from: string; to: string; promotion?: PieceType }) => {
    if (!activeWeakness || feedback.kind === 'done') return false;
    const uci = `${move.from}${move.to}${move.promotion ?? ''}`;
    const c = new Chess(currentBoardFen);
    let mv;
    try {
      mv = c.move({ from: move.from, to: move.to, promotion: move.promotion });
    } catch {
      return false;
    }
    if (!mv) return false;

    if (uci.slice(0, 4) === activeWeakness.bestMoveUci.slice(0, 4)) {
      chessAudio.playVictory();
      setFenOverride(c.fen());
      setFeedback({
        kind: 'done',
        text: isAr ? activeWeakness.explanationAr : activeWeakness.explanationEn,
      });
      onWeaknessSolved(activeWeakness.id);
      return true;
    }
    chessAudio.playIllegal();
    setFeedback({ kind: 'err', text: t.tryAgain });
    return false;
  };

  const hintArrows: BoardArrow[] = useMemo(() => {
    if (!showHint) return [];
    if (pFilter === 'weaknesses' && activeWeakness?.bestMoveUci) {
      return [{ from: activeWeakness.bestMoveUci.slice(0, 2), to: activeWeakness.bestMoveUci.slice(2, 4), color: '#d9a441' }];
    }
    const target = activePuzzle?.solutionUci[stepIdx];
    return target ? [{ from: target.slice(0, 2), to: target.slice(2, 4), color: '#d9a441' }] : [];
  }, [showHint, pFilter, activeWeakness, activePuzzle, stepIdx]);

  const isSideFlipped =
    pFilter === 'weaknesses'
      ? activeWeakness?.sideToMove === 'b'
      : activePuzzle.fen.split(' ')[1] === 'b';

  const mainTabs: Array<{ id: MainTab; en: string; ar: string }> = [
    { id: 'puzzles', en: 'Puzzles', ar: 'الألغاز' },
    { id: 'openings', en: 'Openings', ar: 'الافتتاحيات' },
    { id: 'academy', en: 'Academy & Journey', ar: 'الأكاديمية ورحلتي' },
    { id: 'tutor', en: 'AI Tutor', ar: 'المعلم الذكي' },
    { id: 'tools', en: 'More Tools', ar: 'أدوات متقدمة' },
  ];

  const puzzleFilters: Array<{ id: PuzzleFilter; en: string; ar: string }> = [
    { id: 'all', en: 'All', ar: 'الكل' },
    { id: 'daily', en: 'Daily', ar: 'يومي' },
    { id: 'weekly', en: 'Weekly', ar: 'أسبوعي' },
    { id: 'rush', en: 'Puzzle Rush', ar: 'سباق الألغاز' },
    { id: 'checkmate', en: 'Checkmates', ar: 'كش مات' },
    { id: 'fork', en: 'Forks', ar: 'شوكة' },
    { id: 'pin', en: 'Pins', ar: 'تثبيت' },
    { id: 'skewer', en: 'Skewers', ar: 'سيخ' },
    { id: 'discovered', en: 'Discovered', ar: 'كش مكشوف' },
    { id: 'defense', en: 'Defense', ar: 'دفاع' },
    { id: 'endgame', en: 'Endgames', ar: 'نهايات' },
    { id: 'srs', en: `Review (${dueSrsIds.length})`, ar: `مراجعة (${dueSrsIds.length})` },
    { id: 'weaknesses', en: `My Mistakes (${weaknesses.length})`, ar: `أخطائي (${weaknesses.length})` },
  ];

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 flex flex-col gap-4 animate-view-enter">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-3xl font-bold">{t.trainingTitle}</h1>
        <span className="text-xs text-[var(--text-secondary)] tabular-nums">
          {solvedPuzzleIds.length} / {PUZZLES.length} {t.solved} · {completedLessons.length}/12 {isAr ? 'دروس' : 'lessons'}
        </span>
      </div>

      {/* Primary 5-section segmented bar */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-elevated)] overflow-x-auto">
        {mainTabs.map((mt) => (
          <button
            key={mt.id}
            type="button"
            onClick={() => setMainTab(mt.id)}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              mainTab === mt.id
                ? 'bg-[var(--surface-panel)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {isAr ? mt.ar : mt.en}
          </button>
        ))}
      </div>

      {mainTab === 'openings' && (
        <OpeningLibraryTab
          settings={settings}
          repertoire={repertoire}
          onSaveRepertoire={onSaveRepertoire}
          onRemoveRepertoire={onRemoveRepertoire}
          onPracticeFen={onPracticeFen}
        />
      )}

      {mainTab === 'academy' && (
        <AcademyTab
          settings={settings}
          completedLessons={completedLessons}
          onCompleteLesson={onCompleteLesson}
        />
      )}

      {mainTab === 'tutor' && (
        <AiTutorTab
          settings={settings}
          profile={profile}
          completedLessonsCount={completedLessons.length}
          weaknessesCount={weaknesses.length}
          onJumpToTab={(target) => {
            if (target === 'journey') setMainTab('academy');
            else setMainTab(target);
          }}
        />
      )}

      {mainTab === 'tools' && (
        <ExtraToolsTab
          settings={settings}
          initialTool={initialTool}
          navTick={navTick}
          onPracticeFen={onPracticeFen}
          onMasterGuessResult={onMasterGuessResult}
          onBlindfoldSolved={onBlindfoldSolved}
        />
      )}

      {mainTab === 'puzzles' && (
        <div className="flex flex-col gap-4">
          {/* Puzzle Sub-Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {puzzleFilters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => switchFilter(f.id)}
                className={`px-3 py-1.5 min-h-[34px] rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  pFilter === f.id
                    ? 'bg-[var(--accent-emerald)] text-white'
                    : 'bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isAr ? f.ar : f.en}
              </button>
            ))}
          </div>

          {pFilter === 'rush' && (
            <div className="p-3 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs font-mono-num">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5 font-bold text-amber-400">
                  <Flame className="w-4 h-4" />
                  {isAr ? 'النتيجة:' : 'Score:'} {rushScore}
                </span>
                <span>{isAr ? 'الأفضل:' : 'Best:'} {puzzleRushBest}</span>
                <span className="text-red-400">{isAr ? 'أخطاء:' : 'Strikes:'} {rushStrikes}/3</span>
                <span>
                  {Math.floor(rushSecLeft / 60)}:{String(rushSecLeft % 60).padStart(2, '0')}
                </span>
              </div>
              {!rushActive && (
                <button
                  type="button"
                  onClick={() => switchFilter('rush')}
                  className="px-3 py-1.5 rounded bg-[var(--accent-emerald)] text-white font-sans font-semibold cursor-pointer"
                >
                  {isAr ? 'بدء سباق جديد' : 'Start New Rush'}
                </button>
              )}
            </div>
          )}

          {pFilter === 'weaknesses' && weaknesses.length === 0 ? (
            <div className="p-10 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-center max-w-xl mx-auto my-8">
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{t.noWeaknesses}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
              <div className="w-full max-w-[560px] mx-auto">
                <ChessBoard
                  fen={currentBoardFen}
                  settings={settings}
                  flipped={isSideFlipped}
                  interactive={feedback.kind !== 'done' || pFilter === 'rush'}
                  arrows={hintArrows}
                  onMove={pFilter === 'weaknesses' ? handleWeaknessMove : handlePuzzleMove}
                  testId="training-chess-board"
                />
              </div>

              <aside className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 flex flex-col gap-4">
                {pFilter === 'weaknesses' && activeWeakness ? (
                  <>
                    <div>
                      <span className="text-xs text-red-400 font-semibold">
                        {isAr ? 'خطأ سابق' : 'From Your Game'} · {activeWeakness.blunderSan}
                      </span>
                      <h2 className="text-lg font-bold mt-0.5">
                        {activeWeakness.sideToMove === 'w' ? t.white : t.black} {t.toMove}
                      </h2>
                    </div>
                    {feedback.text && (
                      <div className={`p-3 rounded-lg text-xs ${feedback.kind === 'done' ? 'bg-emerald-600/15 text-emerald-400' : 'bg-red-600/15 text-red-400'}`}>
                        {feedback.text}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setShowHint(true)} className="flex-1 h-10 rounded-md bg-[var(--surface-elevated)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                        <Lightbulb className="w-3.5 h-3.5" /> {t.hint}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWeakIdx((i) => (i + 1) % weaknesses.length);
                          setFenOverride(null);
                          setShowHint(false);
                          setFeedback({ kind: 'idle', text: '' });
                        }}
                        className="flex-1 h-10 rounded-md bg-[var(--accent-emerald)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {t.nextPuzzle} <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-[var(--text-secondary)]">
                          {activePuzzle.theme} · {activePuzzle.rating} ELO
                        </div>
                        <h2 className="text-lg font-bold mt-0.5">
                          {isAr ? activePuzzle.titleAr : activePuzzle.title}
                        </h2>
                      </div>
                      {solvedPuzzleIds.includes(activePuzzle.id) && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                      )}
                    </div>

                    <p className="text-xs text-[var(--text-secondary)]">
                      {activePuzzle.fen.split(' ')[1] === 'w' ? t.white : t.black} {t.toMove}
                      {activePuzzle.solutionUci.length > 1
                        ? ` · ${Math.ceil(activePuzzle.solutionUci.length / 2)} ${t.movesWord}`
                        : ` · 1 ${t.moveWord}`}
                    </p>

                    {showHint && (
                      <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-500/30 text-xs text-amber-400">
                        {isAr ? activePuzzle.hintAr : activePuzzle.hintEn}
                      </div>
                    )}

                    {feedback.text && (
                      <div
                        className={`p-3 rounded-lg text-xs font-medium leading-relaxed ${
                          feedback.kind === 'err' ? 'bg-red-600/15 text-red-400' : 'bg-emerald-600/15 text-emerald-400'
                        }`}
                      >
                        {feedback.kind === 'done' && <div className="font-bold mb-1">{t.puzzleComplete}</div>}
                        {feedback.text}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setShowHint(true)}
                        className="h-10 rounded-md bg-[var(--surface-elevated)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Lightbulb className="w-3.5 h-3.5" /> {t.hint}
                      </button>
                      <button
                        type="button"
                        onClick={() => resetPuzzleState()}
                        className="h-10 rounded-md bg-[var(--surface-elevated)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> {t.resetPuzzle}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => resetPuzzleState((puzzleIdx + 1) % Math.max(1, filteredPuzzles.length))}
                      className="h-11 rounded-md bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {t.nextPuzzle} <ArrowRight className="w-4 h-4" />
                    </button>

                    <div className="max-h-52 overflow-y-auto flex flex-col gap-1 pt-2 border-t border-[var(--border-subtle)]">
                      {filteredPuzzles.map((p, idx) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => resetPuzzleState(idx)}
                          className={`flex items-center justify-between px-2.5 py-2 rounded-md text-xs cursor-pointer ${
                            idx === puzzleIdx % Math.max(1, filteredPuzzles.length)
                              ? 'bg-[var(--accent-emerald)]/15 font-bold text-[var(--text-primary)]'
                              : 'hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <span className="truncate">{isAr ? p.titleAr : p.title}</span>
                          <span className="font-mono-num shrink-0 ms-2">
                            {solvedPuzzleIds.includes(p.id) ? '✓ ' : ''}
                            {p.rating}
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </aside>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
