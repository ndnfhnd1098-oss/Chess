import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowLeft, CheckCircle2, Lightbulb, Play, RotateCcw } from 'lucide-react';
import { ACADEMY_LESSONS } from '../../game/academy';
import { chessAudio } from '../../game/sound';
import { AcademyLesson, AppSettings, BoardArrow, PieceType } from '../../game/types';
import { ChessBoard } from '../ChessBoard';

interface AcademyTabProps {
  settings: AppSettings;
  completedLessons: string[];
  onCompleteLesson: (lesson: AcademyLesson) => void;
}

export function AcademyTab({ settings, completedLessons, onCompleteLesson }: AcademyTabProps) {
  const isAr = settings.language === 'ar';
  const [activeLesson, setActiveLesson] = useState<AcademyLesson | null>(null);
  const [lessonStep, setLessonStep] = useState<'learn' | 'exercise'>('learn');
  const [demoPly, setDemoPly] = useState(0);
  const [exerciseFen, setExerciseFen] = useState<string | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'idle' | 'ok' | 'err' | 'done'; text: string }>({
    kind: 'idle',
    text: '',
  });

  const isUnlocked = (les: AcademyLesson) =>
    les.requires.length === 0 || les.requires.every((req) => completedLessons.includes(req));

  const openLesson = (les: AcademyLesson) => {
    setActiveLesson(les);
    setLessonStep('learn');
    setDemoPly(0);
    setExerciseFen(null);
    setStepIdx(0);
    setShowHint(false);
    setFeedback({ kind: 'idle', text: '' });
  };

  const demoBoard = useMemo(() => {
    if (!activeLesson) return { fen: new Chess().fen(), lastMove: null as { from: string; to: string } | null };
    const c = new Chess(activeLesson.demoFen);
    let lastMove: { from: string; to: string } | null = null;
    for (let i = 0; i < Math.min(demoPly, activeLesson.demoMovesSan.length); i++) {
      try {
        const mv = c.move(activeLesson.demoMovesSan[i]);
        if (mv) lastMove = { from: mv.from, to: mv.to };
      } catch {
        break;
      }
    }
    return { fen: c.fen(), lastMove };
  }, [activeLesson, demoPly]);

  const currentExerciseFen = exerciseFen ?? activeLesson?.exerciseFen ?? new Chess().fen();

  const handleExerciseMove = (move: { from: string; to: string; promotion?: PieceType }) => {
    if (!activeLesson || feedback.kind === 'done') return false;
    const expected = activeLesson.exerciseSolutionUci[stepIdx];
    const uci = `${move.from}${move.to}${move.promotion ?? ''}`;
    const c = new Chess(currentExerciseFen);
    let mv;
    try {
      mv = c.move({ from: move.from, to: move.to, promotion: move.promotion });
    } catch {
      return false;
    }
    if (!mv) return false;

    const ok =
      uci === expected ||
      (expected.length === 4 && uci.startsWith(expected)) ||
      (c.isCheckmate() && activeLesson.exerciseSolutionUci.length === 1);

    if (!ok) {
      chessAudio.playIllegal();
      setFeedback({
        kind: 'err',
        text: isAr ? 'ليست النقلة المطلوبة — جرّب مرة أخرى أو استخدم التلميح.' : 'Not the best move — try again or view the hint.',
      });
      return false;
    }

    setExerciseFen(c.fen());
    if (stepIdx + 1 >= activeLesson.exerciseSolutionUci.length) {
      chessAudio.playVictory();
      setFeedback({
        kind: 'done',
        text: isAr
          ? `أحسنت! أكملت المرحلة ${activeLesson.stage} وحصلت على +${activeLesson.xpReward} XP.`
          : `Stage ${activeLesson.stage} complete! Earned +${activeLesson.xpReward} XP.`,
      });
      onCompleteLesson(activeLesson);
      return true;
    }

    chessAudio.playMove();
    setFeedback({ kind: 'ok', text: isAr ? 'ممتاز! واصل.' : 'Correct! Keep going.' });
    const reply = activeLesson.exerciseSolutionUci[stepIdx + 1];
    window.setTimeout(() => {
      const c2 = new Chess(c.fen());
      const r = c2.move({
        from: reply.slice(0, 2),
        to: reply.slice(2, 4),
        promotion: reply[4] as PieceType | undefined,
      });
      if (r) {
        setExerciseFen(c2.fen());
        setStepIdx(stepIdx + 2);
        chessAudio.playMove();
      }
    }, 350);
    return true;
  };

  const hintArrows: BoardArrow[] = useMemo(() => {
    if (!showHint || !activeLesson || lessonStep !== 'exercise') return [];
    const target = activeLesson.exerciseSolutionUci[stepIdx];
    return target ? [{ from: target.slice(0, 2), to: target.slice(2, 4), color: '#d9a441' }] : [];
  }, [showHint, activeLesson, lessonStep, stepIdx]);

  if (activeLesson) {
    return (
      <div className="flex flex-col gap-4 animate-view-enter">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveLesson(null)}
            className="h-9 px-3 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
            {isAr ? 'العودة إلى رحلتي' : 'Back to Skill Tree'}
          </button>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-elevated)] text-xs">
            <button
              type="button"
              onClick={() => setLessonStep('learn')}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                lessonStep === 'learn' ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
              }`}
            >
              {isAr ? 'الشرح' : 'Lesson'}
            </button>
            <button
              type="button"
              onClick={() => {
                setLessonStep('exercise');
                setExerciseFen(null);
                setStepIdx(0);
                setShowHint(false);
                setFeedback({ kind: 'idle', text: '' });
              }}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                lessonStep === 'exercise' ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
              }`}
            >
              {isAr ? 'التمرين التطبيقي' : 'Practice Test'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-5 items-start">
          <div className="w-full max-w-[540px] mx-auto flex flex-col gap-2.5">
            <ChessBoard
              fen={lessonStep === 'learn' ? demoBoard.fen : currentExerciseFen}
              settings={settings}
              lastMove={lessonStep === 'learn' ? demoBoard.lastMove : null}
              interactive={lessonStep === 'exercise' && feedback.kind !== 'done'}
              arrows={hintArrows}
              onMove={lessonStep === 'exercise' ? handleExerciseMove : undefined}
              testId="academy-lesson-board"
            />
            {lessonStep === 'learn' && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs">
                <div className="flex flex-wrap gap-1 font-mono-num" dir="ltr">
                  <button
                    type="button"
                    onClick={() => setDemoPly(0)}
                    className={`px-2 py-1 rounded cursor-pointer ${demoPly === 0 ? 'bg-[var(--accent-emerald)] text-white' : 'bg-[var(--surface-elevated)]'}`}
                  >
                    Start
                  </button>
                  {activeLesson.demoMovesSan.map((m, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setDemoPly(i + 1)}
                      className={`px-2 py-1 rounded cursor-pointer ${
                        demoPly === i + 1 ? 'bg-[var(--accent-emerald)] text-white font-bold' : 'bg-[var(--surface-elevated)]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 flex flex-col gap-4">
            <div>
              <div className="text-xs text-[var(--accent-emerald)] font-semibold">
                {isAr ? `المرحلة ${activeLesson.stage}` : `Stage ${activeLesson.stage}`} · {activeLesson.difficulty} · +{activeLesson.xpReward} XP
              </div>
              <h2 className="text-xl font-bold mt-0.5">{isAr ? activeLesson.titleAr : activeLesson.titleEn}</h2>
            </div>

            {lessonStep === 'learn' ? (
              <>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {isAr ? activeLesson.explanationAr : activeLesson.explanationEn}
                </p>
                <div className="flex flex-col gap-1.5 text-xs">
                  <div className="font-bold">{isAr ? 'أهم النقاط:' : 'Key Takeaways:'}</div>
                  {(isAr ? activeLesson.takeawaysAr : activeLesson.takeawaysEn).map((pt, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-[var(--surface-elevated)]">
                      {i + 1}. {pt}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setLessonStep('exercise')}
                  className="h-11 rounded-md bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {isAr ? 'ابدأ التمرين لإكمال المرحلة' : 'Start Exercise to Unlock Next'}
                </button>
              </>
            ) : (
              <>
                <p className="text-sm font-medium">
                  {isAr ? activeLesson.exercisePromptAr : activeLesson.exercisePromptEn}
                </p>

                {showHint && (
                  <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-500/30 text-xs text-amber-400">
                    {isAr ? activeLesson.exerciseHintAr : activeLesson.exerciseHintEn}
                  </div>
                )}

                {feedback.text && (
                  <div
                    className={`p-3 rounded-lg text-xs font-medium leading-relaxed ${
                      feedback.kind === 'done'
                        ? 'bg-emerald-600/15 text-emerald-400'
                        : feedback.kind === 'ok'
                        ? 'bg-emerald-600/10 text-emerald-400'
                        : 'bg-red-600/15 text-red-400'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="h-10 rounded-md bg-[var(--surface-elevated)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    {isAr ? 'تلميح' : 'Hint'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExerciseFen(null);
                      setStepIdx(0);
                      setShowHint(false);
                      setFeedback({ kind: 'idle', text: '' });
                    }}
                    className="h-10 rounded-md bg-[var(--surface-elevated)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {isAr ? 'إعادة' : 'Reset'}
                  </button>
                </div>

                {feedback.kind === 'done' && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = ACADEMY_LESSONS.findIndex((l) => l.id === activeLesson.id) + 1;
                      if (nextIdx < ACADEMY_LESSONS.length) openLesson(ACADEMY_LESSONS[nextIdx]);
                      else setActiveLesson(null);
                    }}
                    className="h-10 rounded-md bg-[var(--accent-emerald)] text-white text-xs font-semibold cursor-pointer"
                  >
                    {isAr ? 'الانتقال إلى المرحلة التالية' : 'Continue to Next Stage'}
                  </button>
                )}
              </>
            )}
          </aside>
        </div>
      </div>
    );
  }

  const pct = Math.round((completedLessons.length / ACADEMY_LESSONS.length) * 100);

  return (
    <div className="flex flex-col gap-5 animate-view-enter">
      {/* Journey Progress Header */}
      <div className="p-5 rounded-2xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold">{isAr ? 'رحلتي في الشطرنج' : 'My Chess Journey'}</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {isAr
              ? 'أكمل الدروس التفاعلية والتمارين لفتح مراحل شجرة المهارات وكسب XP مجاناً.'
              : 'Complete interactive lessons and tests to unlock every stage of the skill tree — 100% free.'}
          </p>
        </div>
        <div className="w-full sm:w-56 flex flex-col gap-1.5 shrink-0">
          <div className="flex justify-between text-xs font-semibold tabular-nums">
            <span>{completedLessons.length} / {ACADEMY_LESSONS.length}</span>
            <span className="text-[var(--accent-emerald)]">{pct}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-[var(--surface-elevated)] overflow-hidden">
            <div className="h-full bg-[var(--accent-emerald)] transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      {/* Interactive 12-Stage Skill Tree Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {ACADEMY_LESSONS.map((les) => {
          const done = completedLessons.includes(les.id);
          const unlocked = isUnlocked(les);
          return (
            <button
              key={les.id}
              type="button"
              onClick={() => openLesson(les)}
              className={`p-4 rounded-xl border text-start flex flex-col gap-2.5 transition-all cursor-pointer ${
                done
                  ? 'bg-[var(--surface-panel)] border-[var(--accent-emerald)]/70'
                  : unlocked
                  ? 'bg-[var(--surface-panel)] border-[var(--border-subtle)] hover:border-[var(--accent-emerald)]/60'
                  : 'bg-[var(--surface-panel)]/65 border-[var(--border-subtle)] hover:border-[var(--accent-emerald)]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono-num text-[var(--text-secondary)]">
                  {String(les.stage).padStart(2, '0')} · {les.difficulty}
                </span>
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                  <span className={`font-semibold font-mono-num ${unlocked ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-secondary)]'}`}>
                    +{les.xpReward} XP
                  </span>
                )}
              </div>
              <div>
                <div className="text-sm font-bold">{isAr ? les.titleAr : les.titleEn}</div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-1">
                  {isAr ? les.summaryAr : les.summaryEn}
                </p>
              </div>
              {!unlocked && (
                <div className="text-[10px] text-[var(--text-secondary)]">
                  {isAr ? 'مفتوح للاستعراض الحر أو أكمل المرحلة السابقة أولاً' : 'Open to jump ahead — recommended after prior stage'}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
