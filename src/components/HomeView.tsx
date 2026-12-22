import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Eye,
  Flame,
  GraduationCap,
  Play,
  Puzzle,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { computeLevelFromXp } from '../game/achievements';
import { ACADEMY_LESSONS } from '../game/academy';
import { getDailyPuzzle, PUZZLES } from '../game/puzzles';
import { getCopy } from '../i18n/translations';
import {
  AppSettings,
  OnlinePlayerSummary,
  PlayerProfile,
  SavedGame,
} from '../game/types';
import { ChessBoard } from './ChessBoard';

interface HomeViewProps {
  settings: AppSettings;
  profile: PlayerProfile;
  games: SavedGame[];
  solvedPuzzleIds: string[];
  completedLessonsCount: number;
  puzzleRushBest: number;
  onPlayOnline: () => void;
  onStartGame: () => void;
  onPlayComputer: () => void;
  onOpenFriends: () => void;
  onOpenDailyPuzzle: () => void;
  onOpenPuzzleRush: () => void;
  onOpenAcademy: () => void;
  onOpenWatch: () => void;
  onOpenCoach: () => void;
  onOpenAnalysis: (gameId?: string) => void;
  onOpenProfile: () => void;
}

const AVATAR_TONES = [
  'bg-[#2ea577] text-[#0b1f17]',
  'bg-[#4c7ea8] text-[#eef6fc]',
  'bg-[#c48b3b] text-[#1e1406]',
  'bg-[#8f6ba8] text-[#f5eef9]',
  'bg-[#b85f52] text-[#fdf2f0]',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'CH';
}

function getGameResultBadge(game: SavedGame, isAr: boolean): { label: string; cls: string } {
  if (game.result === '1/2-1/2') {
    return {
      label: isAr ? 'تعادل' : 'Draw',
      cls: 'text-[#d4cfc4] bg-[#4a4741]/60',
    };
  }
  const won =
    game.playerColor === 'both'
      ? null
      : (game.result === '1-0' && game.playerColor === 'w') ||
        (game.result === '0-1' && game.playerColor === 'b');
  if (won === null) {
    return {
      label: game.result,
      cls: 'text-[var(--text-secondary)] bg-[var(--surface-elevated)]',
    };
  }
  return won
    ? { label: isAr ? 'فوز' : 'Win', cls: 'text-emerald-400 bg-emerald-500/15' }
    : { label: isAr ? 'خسارة' : 'Loss', cls: 'text-rose-400 bg-rose-500/15' };
}

export function HomeView({
  settings,
  profile,
  games,
  solvedPuzzleIds,
  completedLessonsCount,
  puzzleRushBest,
  onPlayOnline,
  onStartGame,
  onPlayComputer,
  onOpenFriends,
  onOpenDailyPuzzle,
  onOpenPuzzleRush,
  onOpenAcademy,
  onOpenWatch,
  onOpenCoach,
  onOpenAnalysis,
  onOpenProfile,
}: HomeViewProps) {
  const t = getCopy(settings.language);
  const isAr = settings.language === 'ar';

  const [friends, setFriends] = useState<OnlinePlayerSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<OnlinePlayerSummary[]>([]);

  // Load real friends & community players from existing backend endpoints
  useEffect(() => {
    let active = true;
    fetch(`/api/friends/${encodeURIComponent(profile.id)}`)
      .then((r) => (r.ok ? r.json() : { friends: [] }))
      .then((d) => {
        if (active && Array.isArray(d?.friends)) setFriends(d.friends);
      })
      .catch(() => {});

    fetch('/api/leaderboard')
      .then((r) => (r.ok ? r.json() : { players: [] }))
      .then((d) => {
        if (active && Array.isArray(d?.players)) setLeaderboard(d.players);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [profile.id]);

  const lvl = computeLevelFromXp(profile.xp);
  const totalGames = profile.wins + profile.losses + profile.draws;
  const winRate = totalGames > 0 ? Math.round((profile.wins / totalGames) * 100) : 0;
  const xpPct = Math.min(100, Math.round((lvl.currentXp / Math.max(1, lvl.neededXp)) * 100));

  const dailyPuzzle = useMemo(() => getDailyPuzzle(), []);
  const dailyDone = solvedPuzzleIds.includes(dailyPuzzle.id) || profile.dailyChallenges.solvePuzzleDone;
  const latestGame = games[0] ?? null;
  const recentGames = games.slice(0, 5);

  // Show real saved friends first; otherwise show real leaderboard players so users can challenge right away
  const displayRoster: Array<{ player: OnlinePlayerSummary; isFriend: boolean }> = useMemo(() => {
    if (friends.length > 0) {
      return friends.slice(0, 5).map((player) => ({ player, isFriend: true }));
    }
    return leaderboard
      .filter((p) => p.id !== profile.id)
      .slice(0, 5)
      .map((player) => ({ player, isFriend: false }));
  }, [friends, leaderboard, profile.id]);

  const dailySide = dailyPuzzle.fen.split(' ')[1] === 'b' ? 'b' : 'w';

  return (
    <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5 animate-view-enter">
      {/* Greeting & Instant Play Row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {isAr ? `مرحباً، ${profile.name}` : `Welcome back, ${profile.name}`}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5 tabular-nums">
            {isAr
              ? `التصنيف ${profile.elo} · ${profile.streak} يوم متتالي · كل المزايا مجانية 100%`
              : `${profile.elo} ELO · ${profile.streak} day streak · 100% free chess & Stockfish analysis`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPlayOnline}
            className="h-10 px-4 rounded-lg bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-[#071811] text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors shadow-sm whitespace-nowrap"
          >
            <Swords className="w-4 h-4" />
            <span>{isAr ? 'العب أونلاين' : 'Play Online'}</span>
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onStartGame}
            className="h-10 px-4 rounded-lg bg-[var(--surface-panel)] hover:bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Play className="w-4 h-4 text-[var(--accent-emerald)]" />
            <span>{isAr ? 'ابدأ مباراة' : 'Start Game'}</span>
          </button>
        </div>
      </div>

      {/* Daily Puzzle Featured Banner (Chess.com-style split card) */}
      <section className="rounded-2xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] shadow-md overflow-hidden grid grid-cols-1 md:grid-cols-[210px_1fr] items-stretch">
        {/* Mini Live Board Preview of Today's Real Daily Puzzle */}
        <div
          role="button"
          tabIndex={0}
          onClick={onOpenDailyPuzzle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenDailyPuzzle();
            }
          }}
          aria-label={isAr ? 'افتح اللغز اليومي' : 'Open Daily Puzzle'}
          className="relative p-3.5 bg-[var(--surface-elevated)]/65 flex items-center justify-center cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-emerald)]"
        >
          <div className="w-full max-w-[180px] aspect-square rounded-lg overflow-hidden shadow-lg transition-transform duration-200 group-hover:scale-[1.03] pointer-events-none">
            <ChessBoard
              fen={dailyPuzzle.fen}
              flipped={dailySide === 'b'}
              interactive={false}
              settings={{ ...settings, showCoordinates: false }}
            />
          </div>
        </div>

        {/* Banner Content */}
        <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--accent-emerald)]">
              <Puzzle className="w-4 h-4" />
              <span>{isAr ? 'اللغز اليومي' : 'Daily Puzzle'}</span>
              <span className="text-[var(--text-secondary)]">·</span>
              <span className="text-[var(--text-secondary)] font-mono-num">{dailyPuzzle.rating} ELO</span>
              {dailyDone && (
                <>
                  <span className="text-[var(--text-secondary)]">·</span>
                  <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isAr ? 'تم الحل' : 'Solved'}
                  </span>
                </>
              )}
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold text-balance">
              {isAr ? dailyPuzzle.titleAr : dailyPuzzle.title}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              {isAr ? dailyPuzzle.hintAr : dailyPuzzle.hintEn}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenDailyPuzzle}
              className="h-10 px-5 rounded-lg bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-[#071811] text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors shadow-sm"
            >
              <Puzzle className="w-4 h-4" />
              <span>{dailyDone ? (isAr ? 'استعراض الألغاز' : 'More Puzzles') : isAr ? 'حل اللغز الآن' : 'Solve Puzzle'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPuzzleRush}
              className="h-10 px-4 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/70 text-[var(--text-primary)] text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Zap className="w-4 h-4 text-amber-400" />
              <span>{isAr ? 'اندفاع الألغاز' : 'Puzzle Rush'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCoach}
              className="h-10 px-4 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/70 text-[var(--text-primary)] text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[var(--accent-emerald)]" />
              <span>{isAr ? 'اسأل المدرب الذكي' : 'Ask AI Coach'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Player Statistics Cards (4-column grid) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={onOpenProfile}
          className="text-start p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] hover:border-[var(--accent-emerald)]/60 shadow-sm transition-colors cursor-pointer flex flex-col gap-1"
        >
          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            {isAr ? 'التصنيف الحالي' : 'ELO Rating'}
          </span>
          <span className="font-display text-2xl font-bold tabular-nums">{profile.elo}</span>
          <span className="text-[11px] text-[var(--text-secondary)] font-mono-num truncate">
            {isAr ? `الأعلى: ${profile.peakElo}` : `Peak ${profile.peakElo} · R ${profile.rapidElo}`}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          className="text-start p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] hover:border-[var(--accent-emerald)]/60 shadow-sm transition-colors cursor-pointer flex flex-col gap-1"
        >
          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
            <Swords className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />
            {t.winRate}
          </span>
          <span className="font-display text-2xl font-bold tabular-nums">{winRate}%</span>
          <span className="text-[11px] text-[var(--text-secondary)] font-mono-num">
            {profile.wins}W / {profile.losses}L / {profile.draws}D
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenDailyPuzzle}
          className="text-start p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] hover:border-[var(--accent-emerald)]/60 shadow-sm transition-colors cursor-pointer flex flex-col gap-1"
        >
          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            {isAr ? 'الألغاز المحلولة' : 'Puzzles Solved'}
          </span>
          <span className="font-display text-2xl font-bold tabular-nums">
            {solvedPuzzleIds.length} <span className="text-sm font-normal text-[var(--text-secondary)]">/ {PUZZLES.length}</span>
          </span>
          <span className="text-[11px] text-[var(--text-secondary)] font-mono-num">
            {profile.streak} {t.streak} · {isAr ? `أفضل Rush: ${puzzleRushBest}` : `Rush Best ${puzzleRushBest}`}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          className="text-start p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] hover:border-[var(--accent-emerald)]/60 shadow-sm transition-colors cursor-pointer flex flex-col gap-1.5"
        >
          <span className="text-xs text-[var(--text-secondary)] flex items-center justify-between">
            <span>{t.level} {lvl.level}</span>
            <span className="font-mono-num">{lvl.currentXp}/{lvl.neededXp} XP</span>
          </span>
          <span className="font-display text-2xl font-bold tabular-nums">{xpPct}%</span>
          <div className="h-2 rounded-full bg-[var(--surface-elevated)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent-emerald)] transition-all duration-300"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </button>
      </section>

      {/* Featured Challenges */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold">{isAr ? 'التحديات المميزة' : 'Featured Challenges'}</h2>
          <button
            type="button"
            onClick={onOpenAcademy}
            className="text-xs font-semibold text-[var(--accent-emerald)] hover:underline cursor-pointer flex items-center gap-0.5"
          >
            <span>{isAr ? 'عرض الكل' : 'Explore all'}</span>
            <ChevronRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <button
            type="button"
            onClick={onOpenPuzzleRush}
            className="text-start p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] hover:border-amber-400/60 shadow-sm transition-colors cursor-pointer flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold">{isAr ? 'تحدي Puzzle Rush' : 'Puzzle Rush'}</div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                {isAr ? '3 دقائق و3 فرص — كم لغزاً ستحل؟' : '3 minutes, 3 strikes — beat your best streak.'}
              </p>
              <div className="text-[11px] font-semibold text-amber-400 mt-2 font-mono-num">
                {isAr ? `أفضل نتيجة: ${puzzleRushBest}` : `Best score: ${puzzleRushBest}`}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenAcademy}
            className="text-start p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] hover:border-[var(--accent-emerald)]/60 shadow-sm transition-colors cursor-pointer flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-lg bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold">{isAr ? 'رحلتي في الشطرنج' : 'Chess Academy'}</div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                {isAr ? '12 مرحلة من الأساسيات حتى الإتقان.' : '12 interactive stages from basics to mastery.'}
              </p>
              <div className="text-[11px] font-semibold text-[var(--accent-emerald)] mt-2 font-mono-num">
                {completedLessonsCount} / {ACADEMY_LESSONS.length} {isAr ? 'دروس مكتملة' : 'stages completed'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenWatch}
            className="text-start p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] hover:border-sky-400/60 shadow-sm transition-colors cursor-pointer flex items-start gap-3.5"
          >
            <div className="w-10 h-10 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold">{isAr ? 'مباريات الأساتذة' : 'Master Games'}</div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                {isAr ? 'شاهد وخمّن نقلات مورفي والألعاب الخالدة.' : 'Replay Morphy & classics with Guess the Move.'}
              </p>
              <div className="text-[11px] font-semibold text-sky-400 mt-2">
                {isAr ? 'شاهد وتعلّم الآن' : 'Watch & guess now'}
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Main Split Dashboard: Recent Games + Stockfish Review | Friends List */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5 items-start">
        {/* Left column: Quick Analysis CTA + Recent Games History */}
        <div className="flex flex-col gap-4">
          {/* Quick Access to Game Analysis (Stockfish 19) */}
          <div className="p-4 sm:p-5 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)] flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold">
                  {isAr ? 'تحليل فوري بمحرك Stockfish 19' : 'Stockfish 19 Game Review'}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
                  {latestGame
                    ? `${latestGame.whiteName} vs ${latestGame.blackName} · ${latestGame.movesSan.length} ${t.movesWord}`
                    : isAr
                    ? 'افتح التحليل المجاني الكامل أو استورد PGN.'
                    : 'Free full accuracy, graph, brilliant moves & PGN import.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenAnalysis(latestGame?.id)}
              className="h-9 px-4 rounded-lg bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-[#071811] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {isAr ? 'حلّل الآن مجاناً' : 'Analyze Game'}
            </button>
          </div>

          {/* Recent Games History */}
          <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--accent-emerald)]" />
                {isAr ? 'سجل المباريات الأخيرة' : 'Recent Games'}
              </h2>
              <button
                type="button"
                onClick={onOpenProfile}
                className="text-xs font-semibold text-[var(--accent-emerald)] hover:underline cursor-pointer"
              >
                {isAr ? 'عرض الكل' : 'View all'}
              </button>
            </div>

            {recentGames.length === 0 ? (
              <div className="p-6 text-center flex flex-col items-center gap-3">
                <p className="text-xs text-[var(--text-secondary)]">
                  {isAr ? 'لا توجد مباريات محفوظة بعد.' : 'No games played yet. Start your first match!'}
                </p>
                <button
                  type="button"
                  onClick={onPlayComputer}
                  className="h-9 px-4 rounded-lg bg-[var(--surface-elevated)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />
                  <span>{isAr ? 'العب ضد الكمبيوتر' : 'Play Against Computer'}</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentGames.map((g) => {
                  const badge = getGameResultBadge(g, isAr);
                  return (
                    <div
                      key={g.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--surface-elevated)]/45 transition-colors"
                    >
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <div className="text-xs sm:text-sm font-semibold truncate">
                          {g.whiteName} <span className="text-[var(--text-secondary)] font-normal">vs</span> {g.blackName}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] font-mono-num flex items-center gap-2">
                          <span>{g.movesSan.length} {t.movesWord}</span>
                          <span>·</span>
                          <span className="capitalize">{g.mode}</span>
                          {g.analysis && (
                            <>
                              <span>·</span>
                              <span className="text-[var(--accent-emerald)]">
                                {Math.round(g.analysis.whiteAccuracy)}% / {Math.round(g.analysis.blackAccuracy)}%
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold tabular-nums ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenAnalysis(g.id)}
                          className="h-8 px-2.5 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/80 text-[11px] font-semibold cursor-pointer transition-colors"
                        >
                          {isAr ? 'تحليل' : 'Analyze'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right column: Friends List with Avatars & Challenge Buttons */}
        <div className="rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--accent-emerald)]" />
              {friends.length > 0
                ? isAr ? 'الأصدقاء' : 'Friends'
                : isAr ? 'لاعبون للتحدي' : 'Friends & Challengers'}
            </h2>
            <button
              type="button"
              onClick={onOpenFriends}
              className="text-xs font-semibold text-[var(--accent-emerald)] hover:underline cursor-pointer"
            >
              {isAr ? 'إدارة' : 'Manage'}
            </button>
          </div>

          {displayRoster.length === 0 ? (
            <div className="p-6 text-center flex flex-col items-center gap-3">
              <p className="text-xs text-[var(--text-secondary)]">
                {isAr
                  ? 'أضف أصدقاء أو أنشئ غرفة خاصة لتحديهم مباشرة.'
                  : 'Add friends or share a private room code to play together.'}
              </p>
              <button
                type="button"
                onClick={onOpenFriends}
                className="h-9 px-4 rounded-lg bg-[var(--accent-emerald)] text-[#071811] text-xs font-bold cursor-pointer"
              >
                {isAr ? 'العب مع الأصدقاء' : 'Play with Friends'}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {displayRoster.map(({ player, isFriend }, idx) => (
                <div
                  key={player.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--surface-elevated)]/45 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${AVATAR_TONES[idx % AVATAR_TONES.length]}`}
                      aria-hidden="true"
                    >
                      {getInitials(player.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{player.name}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                        {player.elo} ELO · {isFriend ? (isAr ? 'صديق' : 'Friend') : `${player.wins}W`}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenFriends}
                    className="h-8 px-3 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--accent-emerald)] hover:text-[#071811] text-[var(--text-primary)] text-xs font-semibold cursor-pointer transition-colors shrink-0"
                  >
                    {t.challenge}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="p-3 bg-[var(--surface-elevated)]/45 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-secondary)]">
              {isAr ? 'أنشئ غرفة خاصة في ثوانٍ' : 'Private rooms & tournaments'}
            </span>
            <button
              type="button"
              onClick={onOpenFriends}
              className="font-semibold text-[var(--accent-emerald)] hover:underline cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'إنشاء تحدي' : 'Create Challenge'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
