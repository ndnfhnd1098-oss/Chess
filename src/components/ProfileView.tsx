import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  Crown,
  Flame,
  Shield,
  Star,
  Target,
  Trash2,
  Trophy,
  Users,
  Zap,
  BarChart3,
} from 'lucide-react';
import { ACHIEVEMENTS, computeLevelFromXp } from '../game/achievements';
import { getCopy } from '../i18n/translations';
import { AchievementDef, AppSettings, PlayerProfile, SavedGame } from '../game/types';

import { LearningMeta } from '../game/storage';

interface ProfileViewProps {
  settings: AppSettings;
  profile: PlayerProfile;
  games: SavedGame[];
  completedLessonsCount?: number;
  repertoireCount?: number;
  learningMeta?: LearningMeta;
  onRename: (name: string) => void;
  onReplayGame: (gameId: string) => void;
  onDeleteGame: (gameId: string) => void;
  onOpenCommunity?: () => void;
}

const ICONS: Record<AchievementDef['icon'], typeof Trophy> = {
  trophy: Trophy,
  flame: Flame,
  brain: Brain,
  target: Target,
  crown: Crown,
  book: BookOpen,
  zap: Zap,
  shield: Shield,
  award: Award,
  star: Star,
};

export function ProfileView({
  settings,
  profile,
  games,
  completedLessonsCount = 0,
  repertoireCount = 0,
  learningMeta,
  onRename,
  onReplayGame,
  onDeleteGame,
  onOpenCommunity,
}: ProfileViewProps) {
  const t = getCopy(settings.language);
  const isAr = settings.language === 'ar';
  const [editingName, setEditingName] = useState(profile.name);
  const [savedNotice, setSavedNotice] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const lvl = computeLevelFromXp(profile.xp);
  const totalGames = profile.wins + profile.losses + profile.draws;
  const winRate = totalGames > 0 ? Math.round((profile.wins / totalGames) * 100) : 0;

  // Compute average accuracy & phase strengths/weaknesses from real analyzed games
  const perfStats = useMemo(() => {
    const analyzed = games.filter((g) => g.analysis && !g.isStudyGame);
    if (analyzed.length === 0) {
      return { avgAcc: null, opening: null, middlegame: null, endgame: null };
    }
    const accs: number[] = [];
    const op: number[] = [];
    const mid: number[] = [];
    const end: number[] = [];

    for (const g of analyzed) {
      const a = g.analysis!;
      const isW = g.playerColor !== 'b';
      accs.push(isW ? a.whiteAccuracy : a.blackAccuracy);
      const phases = isW ? a.whitePhases : a.blackPhases;
      if (phases.opening !== null) op.push(phases.opening);
      if (phases.middlegame !== null) mid.push(phases.middlegame);
      if (phases.endgame !== null) end.push(phases.endgame);
    }
    const mean = (arr: number[]) => (arr.length ? Math.round((arr.reduce((x, y) => x + y, 0) / arr.length) * 10) / 10 : null);
    return { avgAcc: mean(accs), opening: mean(op), middlegame: mean(mid), endgame: mean(end) };
  }, [games]);

  // SVG rating progress chart
  const ratingPath = useMemo(() => {
    const pts = profile.ratingHistory.length > 0 ? profile.ratingHistory : [{ date: Date.now(), elo: profile.elo, category: 'rapid' }];
    if (pts.length === 1) return `M 0 50 L 500 50`;
    const min = Math.min(...pts.map((p) => p.elo)) - 25;
    const max = Math.max(...pts.map((p) => p.elo)) + 25;
    const range = Math.max(40, max - min);
    return pts
      .map((p, i) => {
        const x = (i / (pts.length - 1)) * 500;
        const y = 92 - ((p.elo - min) / range) * 80;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [profile.ratingHistory, profile.elo]);

  // Identify strongest and weakest phases from analyzed games
  const phaseInsights = useMemo(() => {
    const entries: Array<{ label: string; score: number }> = [];
    if (perfStats.opening !== null) entries.push({ label: t.opening, score: perfStats.opening });
    if (perfStats.middlegame !== null) entries.push({ label: t.middlegame, score: perfStats.middlegame });
    if (perfStats.endgame !== null) entries.push({ label: t.endgame, score: perfStats.endgame });
    if (entries.length < 2) return null;
    const sorted = [...entries].sort((a, b) => b.score - a.score);
    return { strongest: sorted[0], weakest: sorted[sorted.length - 1] };
  }, [perfStats, t.opening, t.middlegame, t.endgame]);

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 flex flex-col gap-6 animate-view-enter">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{t.profileTitle}</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editingName.trim()) {
                onRename(editingName.trim());
                setSavedNotice(true);
                window.setTimeout(() => setSavedNotice(false), 1800);
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              aria-label={t.editName}
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              maxLength={32}
              className="h-9 px-3 rounded-md bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-sm font-medium"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-md bg-[var(--accent-emerald)] text-white text-xs font-semibold cursor-pointer"
            >
              {savedNotice ? t.copied : t.save}
            </button>
          </form>
        </div>

        {/* XP / Level Strip */}
        <div className="w-full sm:w-64 flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span>
              {t.level} {lvl.level}
            </span>
            <span className="font-mono-num text-[var(--text-secondary)]">
              {lvl.currentXp} / {lvl.neededXp} XP
            </span>
          </div>
          <div className="h-2 rounded-full bg-[var(--surface-elevated)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent-emerald)] transition-all duration-300"
              style={{ width: `${Math.min(100, (lvl.currentXp / lvl.neededXp) * 100)}%` }}
            />
          </div>
          <div className="text-xs text-[var(--text-secondary)] tabular-nums">
            {profile.streak} {t.streak}
          </div>
        </div>
      </div>

      {/* Top KPI Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-secondary)]">ELO</span>
          <div className="font-display text-3xl font-bold tabular-nums mt-1">{profile.elo}</div>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            {t.peakElo}: {profile.peakElo}
          </span>
        </div>
        <div className="p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-secondary)]">{t.winRate}</span>
          <div className="font-display text-3xl font-bold tabular-nums mt-1">{winRate}%</div>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            {profile.wins}{isAr ? ' ف' : 'W'} · {profile.losses}{isAr ? ' خ' : 'L'} · {profile.draws}{isAr ? ' ت' : 'D'}
          </span>
        </div>
        <div className="p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-secondary)]">{t.accuracy}</span>
          <div className="font-display text-3xl font-bold tabular-nums mt-1">
            {perfStats.avgAcc !== null ? `${perfStats.avgAcc}%` : '—'}
          </div>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            {profile.gamesAnalyzed} {isAr ? 'مباراة محللة' : 'analyzed'}
          </span>
        </div>
        <div className="p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-secondary)]">{t.tabPuzzles}</span>
          <div className="font-display text-3xl font-bold tabular-nums mt-1">{profile.puzzlesSolved}</div>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            {profile.brilliantMoves} {isAr ? 'نقلة بارعة (!!)' : 'brilliant (!!)'}
          </span>
        </div>
      </div>

      {/* Category Ratings + Community Shortcut */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {(
          [
            [isAr ? 'بوليت' : 'Bullet', profile.bulletElo],
            [isAr ? 'خاطف' : 'Blitz', profile.blitzElo],
            [isAr ? 'سريع' : 'Rapid', profile.rapidElo],
            [isAr ? 'كلاسيكي' : 'Classical', profile.classicalElo],
          ] as const
        ).map(([label, val]) => (
          <div
            key={label}
            className="px-3 py-2.5 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex items-center justify-between text-xs"
          >
            <span className="text-[var(--text-secondary)]">{label}</span>
            <span className="font-mono-num font-bold">{val}</span>
          </div>
        ))}
        {onOpenCommunity && (
          <button
            type="button"
            onClick={onOpenCommunity}
            className="col-span-2 sm:col-span-1 px-3 py-2.5 rounded-lg bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>{t.communityTab}</span>
          </button>
        )}
      </div>

      {/* Detailed Learning Statistics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="px-3.5 py-3 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs">
          <div className="text-[var(--text-secondary)]">{isAr ? 'دروس الأكاديمية' : 'Academy Stages'}</div>
          <div className="font-mono-num font-bold text-base mt-0.5">{completedLessonsCount} / 12</div>
        </div>
        <div className="px-3.5 py-3 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs">
          <div className="text-[var(--text-secondary)]">{isAr ? 'جعبة الافتتاحيات' : 'Saved Repertoire'}</div>
          <div className="font-mono-num font-bold text-base mt-0.5">{repertoireCount}</div>
        </div>
        <div className="px-3.5 py-3 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs">
          <div className="text-[var(--text-secondary)]">{isAr ? 'أفضل سباق ألغاز' : 'Puzzle Rush Best'}</div>
          <div className="font-mono-num font-bold text-base mt-0.5">{learningMeta?.puzzleRushBest ?? 0}</div>
        </div>
        <div className="px-3.5 py-3 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs">
          <div className="text-[var(--text-secondary)]">{isAr ? 'تخمين نقلات الأساتذة' : 'Master Guesses'}</div>
          <div className="font-mono-num font-bold text-base mt-0.5">
            {learningMeta && learningMeta.guessMasterTotal > 0
              ? `${learningMeta.guessMasterCorrect}/${learningMeta.guessMasterTotal}`
              : '0'}
          </div>
        </div>
      </div>

      {/* Rating Progress Chart + Phase Strengths + Daily Challenges */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-5 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col gap-3">
          <h2 className="text-base font-bold">{t.ratingProgress}</h2>
          <div dir="ltr">
            <svg viewBox="0 0 500 100" className="w-full h-36 rounded bg-[var(--surface-elevated)]/60 p-2">
              <line x1="0" y1="50" x2="500" y2="50" stroke="var(--border-subtle)" strokeDasharray="4 4" />
              <path d={ratingPath} fill="none" stroke="var(--accent-emerald)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
            <div className="p-2 rounded-lg bg-[var(--surface-elevated)]">
              <div className="text-[var(--text-secondary)]">{t.opening}</div>
              <div className="font-mono-num font-bold text-sm">{perfStats.opening !== null ? `${perfStats.opening}%` : '—'}</div>
            </div>
            <div className="p-2 rounded-lg bg-[var(--surface-elevated)]">
              <div className="text-[var(--text-secondary)]">{t.middlegame}</div>
              <div className="font-mono-num font-bold text-sm">{perfStats.middlegame !== null ? `${perfStats.middlegame}%` : '—'}</div>
            </div>
            <div className="p-2 rounded-lg bg-[var(--surface-elevated)]">
              <div className="text-[var(--text-secondary)]">{t.endgame}</div>
              <div className="font-mono-num font-bold text-sm">{perfStats.endgame !== null ? `${perfStats.endgame}%` : '—'}</div>
            </div>
          </div>
          {phaseInsights && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <span>
                {t.strengths}: <strong className="text-emerald-500">{phaseInsights.strongest.label} ({phaseInsights.strongest.score}%)</strong>
              </span>
              <span>
                {t.weaknessesLabel}: <strong className="text-amber-500">{phaseInsights.weakest.label} ({phaseInsights.weakest.score}%)</strong>
              </span>
            </div>
          )}
        </div>

        <div className="p-5 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col gap-3">
          <h2 className="text-base font-bold">{t.dailyChallenges}</h2>
          <div className="flex flex-col gap-2.5 text-sm">
            {[
              { done: profile.dailyChallenges.playGameDone, label: isAr ? 'العب مباراة كاملة اليوم' : 'Complete 1 game today' },
              { done: profile.dailyChallenges.solvePuzzleDone, label: isAr ? 'حل لغزاً تكتيكياً واحداً' : 'Solve 1 tactical puzzle' },
              { done: profile.dailyChallenges.analyzeGameDone, label: isAr ? 'حلّل مباراة باستخدام ستوكفيش' : 'Analyze 1 game with Stockfish' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[var(--surface-elevated)]">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${item.done ? 'text-emerald-500' : 'text-[var(--text-secondary)] opacity-45'}`} />
                <span className={`text-xs ${item.done ? 'line-through text-[var(--text-secondary)]' : 'font-medium'}`}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Achievements Grid */}
      <div className="flex flex-col gap-3">
        <h2 className="text-base font-bold">
          {t.achievements} ({profile.unlockedAchievements.length} / {ACHIEVEMENTS.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {ACHIEVEMENTS.map((a) => {
            const Icon = ICONS[a.icon];
            const unlocked = profile.unlockedAchievements.includes(a.id);
            return (
              <div
                key={a.id}
                className={`p-3.5 rounded-xl border flex flex-col gap-2 ${
                  unlocked
                    ? 'bg-[var(--surface-panel)] border-[var(--accent-emerald)]/60'
                    : 'bg-[var(--surface-panel)]/50 border-[var(--border-subtle)] opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className={`w-5 h-5 ${unlocked ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-secondary)]'}`} />
                  <span className="text-[11px] font-mono-num text-[var(--text-secondary)]">+{a.xpReward} XP</span>
                </div>
                <div>
                  <div className="text-xs font-bold">{isAr ? a.titleAr : a.titleEn}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] leading-snug mt-0.5">
                    {isAr ? a.descAr : a.descEn}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Saved Games History */}
      <div className="flex flex-col gap-3">
        <h2 className="text-base font-bold">
          {t.gameHistory} ({games.length})
        </h2>
        <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
          {games.map((g) => (
            <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-semibold flex items-center gap-2">
                  <span className="truncate">
                    {g.whiteName} vs {g.blackName}
                  </span>
                  {g.isStudyGame && <span className="text-xs text-[var(--accent-emerald)]">{t.studyBadge}</span>}
                </div>
                <div className="text-xs text-[var(--text-secondary)] font-mono-num">
                  {g.result} · {g.termination} · {g.movesSan.length} ply
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onReplayGame(g.id)}
                  className="px-3 py-1.5 rounded-md bg-[var(--accent-emerald)] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  {t.replay}
                </button>
                {!g.isStudyGame && (
                  <button
                    type="button"
                    aria-label={t.deleteGame}
                    onClick={() => setDeleteTargetId(g.id)}
                    className="p-1.5 rounded-md hover:bg-red-500/15 text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Delete Game Confirmation Dialog */}
      {deleteTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-xs rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-5 shadow-2xl animate-modal-rise flex flex-col gap-4">
            <h3 className="text-base font-bold">{t.confirmDeleteGame}</h3>
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setDeleteTargetId(null)}
                className="px-4 py-2 text-sm rounded-md bg-[var(--surface-elevated)] cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteGame(deleteTargetId);
                  setDeleteTargetId(null);
                }}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-red-600 text-white cursor-pointer"
              >
                {t.deleteGame}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
