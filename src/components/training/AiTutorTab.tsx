import { useRef, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { buildDailyStudyPlan, buildOfflineTutorReply } from '../../game/learningTools';
import { AppSettings, PlayerProfile } from '../../game/types';

interface AiTutorTabProps {
  settings: AppSettings;
  profile: PlayerProfile;
  completedLessonsCount: number;
  weaknessesCount: number;
  onJumpToTab: (tab: 'puzzles' | 'academy' | 'openings' | 'journey' | 'tools') => void;
}

interface TutorMsg {
  role: 'user' | 'tutor';
  text: string;
}

export function AiTutorTab({
  settings,
  profile,
  completedLessonsCount,
  weaknessesCount,
  onJumpToTab,
}: AiTutorTabProps) {
  const isAr = settings.language === 'ar';
  const [messages, setMessages] = useState<TutorMsg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const studyPlan = buildDailyStudyPlan(profile, completedLessonsCount, weaknessesCount);

  const askTutor = async (question: string) => {
    const q = question.trim();
    if (!q || loading) return;
    const nextHist: TutorMsg[] = [...messages, { role: 'user', text: q }];
    setMessages(nextHist);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          language: settings.language,
          history: nextHist.slice(-6),
          profileContext: {
            elo: profile.elo,
            level: profile.level,
            puzzlesSolved: profile.puzzlesSolved,
            completedLessonsCount,
            weaknessesCount,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data.reply) {
        setMessages((prev) => [...prev, { role: 'tutor', text: data.reply }]);
      } else {
        // Seamless free offline fallback when GEMINI_API_KEY is not configured
        const fallback = buildOfflineTutorReply(q, settings.language, profile, completedLessonsCount, weaknessesCount);
        setMessages((prev) => [...prev, { role: 'tutor', text: fallback }]);
      }
    } catch {
      const fallback = buildOfflineTutorReply(q, settings.language, profile, completedLessonsCount, weaknessesCount);
      setMessages((prev) => [...prev, { role: 'tutor', text: fallback }]);
    } finally {
      setLoading(false);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    }
  };

  const quickPrompts = isAr
    ? ['ماذا يجب أن أدرس تالياً؟', 'أي افتتاح يناسب مستواي؟', 'كيف أقلل الأخطاء الفادحة؟', 'كيف أتطور في النهايات؟']
    : ['What should I study next?', 'Best opening for my rating?', 'How do I stop blundering?', 'How do I improve endgames?'];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5 animate-view-enter">
      {/* Chat Tutor Panel */}
      <div className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <img
            src="/src/assets/images/avatar_coach_1797969249519.jpg"
            alt="AI Personal Chess Tutor"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-full object-cover border border-[var(--border-subtle)] shrink-0"
          />
          <div>
            <h2 className="text-base font-bold">{isAr ? 'المعلم الشخصي الذكي' : 'AI Personal Chess Tutor'}</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {isAr
                ? `مُخصص لمستواك الحالي (${profile.elo} ELO)`
                : `Adapted to your current ${profile.elo} ELO & progress`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => askTutor(p)}
              className="px-3 py-1.5 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/50 text-xs font-medium cursor-pointer"
            >
              {p}
            </button>
          ))}
        </div>

        <div className="min-h-[260px] max-h-[380px] overflow-y-auto flex flex-col gap-2.5 p-3 rounded-lg bg-[var(--surface-elevated)]/45 border border-[var(--border-subtle)]">
          {messages.length === 0 && (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isAr
                ? 'اسأل معلمك الشخصي أي سؤال عن الافتتاحيات أو التكتيك أو النهايات أو خطتك القادمة. يعمل مجاناً بالكامل!'
                : 'Ask your personal tutor anything about openings, tactics, endgames, or your next lesson. Works completely free!'}
            </p>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={`p-3 rounded-lg text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[var(--accent-emerald)] text-white self-end max-w-[85%]'
                  : 'bg-[var(--surface-panel)] border border-[var(--border-subtle)] self-start max-w-[95%]'
              }`}
            >
              {m.text}
            </div>
          ))}
          {loading && <div className="text-xs text-[var(--text-secondary)]">{isAr ? 'يفكر...' : 'Thinking...'}</div>}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askTutor(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isAr ? 'اكتب سؤالك لمعلم الشطرنج...' : 'Ask a chess question...'}
            className="flex-1 h-10 px-3 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent-emerald)]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send"
            className="w-10 h-10 rounded-md bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Personalized Daily Study Plan */}
      <aside className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 flex flex-col gap-3">
        <h3 className="text-base font-bold">{isAr ? 'خطتك الدراسية اليومية' : 'Daily Study Plan'}</h3>
        <div className="flex flex-col gap-2">
          {studyPlan.map((task) => (
            <button
              key={task.id}
              type="button"
              onClick={() => onJumpToTab(task.targetTab)}
              className="p-3 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/40 text-start flex items-center justify-between gap-2 cursor-pointer"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${task.done ? 'text-emerald-500' : 'text-[var(--text-secondary)] opacity-50'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-snug">{isAr ? task.titleAr : task.titleEn}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">~{task.durationMin} min</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
