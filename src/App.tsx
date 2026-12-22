import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Cpu,
  Eye,
  GraduationCap,
  Home,
  Languages,
  Menu,
  Moon,
  MoreHorizontal,
  Palette,
  Play,
  Puzzle,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { evaluateNewAchievements, computeLevelFromXp } from './game/achievements';
import { getTimeControlCategory } from './game/themes';
import { onlineClient, OnlineRoomSnapshot } from './game/onlineClient';
import { chessAudio } from './game/sound';
import {
  LearningMeta,
  loadCompletedLessons,
  loadGames,
  loadLearningMeta,
  loadProfile,
  loadRepertoire,
  loadSettings,
  loadSolvedPuzzles,
  loadSpacedRepetition,
  loadWeaknesses,
  resetAllLocalData,
  saveCompletedLessons,
  saveGames,
  saveLearningMeta,
  saveProfile,
  saveRepertoire,
  saveSettings,
  saveSolvedPuzzles,
  saveSpacedRepetition,
  saveWeaknesses,
} from './game/storage';
import { updateSpacedRepetition } from './game/puzzles';
import { getCopy } from './i18n/translations';
import {
  AcademyLesson,
  AppScreen,
  AppSettings,
  GameAnalysis,
  GameMode,
  PieceColor,
  PlayerProfile,
  PuzzleCategory,
  RepertoireEntry,
  SavedGame,
  SpacedRepetitionItem,
  WeaknessExercise,
} from './game/types';
import { AnalysisView } from './components/AnalysisView';
import { HomeView } from './components/HomeView';
import { PlayView } from './components/PlayView';
import { ProfileView } from './components/ProfileView';
import { SettingsModal } from './components/SettingsModal';
import { SocialView } from './components/SocialView';
import { TrainingView } from './components/TrainingView';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [games, setGames] = useState<SavedGame[]>(() => loadGames());
  const [solvedPuzzles, setSolvedPuzzles] = useState<string[]>(() => loadSolvedPuzzles());
  const [weaknesses, setWeaknesses] = useState<WeaknessExercise[]>(() => loadWeaknesses());
  const [repertoire, setRepertoire] = useState<RepertoireEntry[]>(() => loadRepertoire());
  const [completedLessons, setCompletedLessons] = useState<string[]>(() => loadCompletedLessons());
  const [spacedRepetition, setSpacedRepetition] = useState<SpacedRepetitionItem[]>(() => loadSpacedRepetition());
  const [learningMeta, setLearningMeta] = useState<LearningMeta>(() => loadLearningMeta());

  const [screen, setScreen] = useState<AppScreen>(() => {
    if (typeof window === 'undefined') return 'home';
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'play';
    if (params.get('share')) return 'analysis';
    return 'home';
  });

  const [mode, setMode] = useState<GameMode>('ai');
  const [timeControlId, setTimeControlId] = useState('rapid-10-0');
  const [aiId, setAiId] = useState('ai-intermediate');
  const [playerSide, setPlayerSide] = useState<PieceColor | 'random'>('w');
  const [practiceFen, setPracticeFen] = useState<string | undefined>(undefined);
  const [selectedAnalysisGameId, setSelectedAnalysisGameId] = useState<string | null>(() => games[0]?.id ?? null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Deep-link state so sidebar, dashboard & bottom bar open the exact existing sub-tab
  const [socialInitialTab, setSocialInitialTab] = useState<'leaderboard' | 'friends' | 'tournaments'>('leaderboard');
  const [socialNavTick, setSocialNavTick] = useState(0);
  const [trainingInitialTab, setTrainingInitialTab] = useState<'puzzles' | 'openings' | 'academy' | 'tutor' | 'tools'>('puzzles');
  const [trainingInitialFilter, setTrainingInitialFilter] = useState<'all' | 'daily' | 'rush'>('all');
  const [trainingInitialTool, setTrainingInitialTool] = useState<'guess' | 'blindfold' | 'tablebase' | 'dictionary'>('guess');
  const [trainingNavTick, setTrainingNavTick] = useState(0);

  // Live online match state
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [onlineColor, setOnlineColor] = useState<PieceColor>('w');

  // Sync theme, background preset, RTL direction, audio setting & sound pack
  useEffect(() => {
    const html = document.documentElement;
    if (settings.colorMode === 'dark') html.classList.add('dark');
    else html.classList.remove('dark');
    html.dataset.bg = settings.backgroundTheme || 'forest';
    html.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    html.lang = settings.language;
    chessAudio.enabled = settings.soundEnabled;
    chessAudio.pack = settings.soundPack || 'wood';
    saveSettings(settings);
  }, [settings]);

  // Sync document.body.dataset.state when on non-play screens
  useEffect(() => {
    if (screen === 'home' || screen === 'title') {
      document.body.dataset.state = 'title';
    } else if (screen !== 'play') {
      document.body.dataset.state = 'playing';
    }
  }, [screen]);

  // Listen for live WebSocket room state updates globally
  useEffect(() => {
    const unsub = onlineClient.subscribe((msg) => {
      if (msg.type === 'room_state') {
        setOnlineRoom(msg.room as OnlineRoomSnapshot);
      }
    });
    return unsub;
  }, []);

  // Load shared game if ?share=ID is present in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get('share');
    if (!shareId) return;
    fetch(`/api/games/${encodeURIComponent(shareId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.game) {
          const g = d.game as SavedGame;
          setGames((prev) => {
            if (prev.some((x) => x.id === g.id)) return prev;
            const next = [g, ...prev];
            saveGames(next);
            return next;
          });
          setSelectedAnalysisGameId(g.id);
          setScreen('analysis');
        }
      })
      .catch(() => {});
  }, []);

  const persistProfileUpdate = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const updated = updater(prev);
      const { unlocked, xpGained } = evaluateNewAchievements(updated);
      const nextXp = updated.xp + xpGained;
      const finalProfile: PlayerProfile = {
        ...updated,
        xp: nextXp,
        level: computeLevelFromXp(nextXp).level,
        unlockedAchievements: unlocked.length > 0 ? [...updated.unlockedAchievements, ...unlocked] : updated.unlockedAchievements,
      };
      saveProfile(finalProfile);
      return finalProfile;
    });
  }, []);

  const handleGameFinished = useCallback(
    (game: SavedGame, eloDelta: number) => {
      setGames((prev) => {
        const next = [game, ...prev];
        saveGames(next);
        return next;
      });
      setSelectedAnalysisGameId(game.id);

      if (game.mode === 'local') {
        persistProfileUpdate((p) => ({
          ...p,
          xp: p.xp + 25,
          dailyChallenges: { ...p.dailyChallenges, playGameDone: true },
        }));
        return;
      }

      const myScore: 1 | 0.5 | 0 =
        game.result === '1/2-1/2'
          ? 0.5
          : (game.result === '1-0' && game.playerColor === 'w') || (game.result === '0-1' && game.playerColor === 'b')
          ? 1
          : 0;

      const category = getTimeControlCategory(game.timeControlId);

      persistProfileUpdate((p) => {
        const nextElo = Math.max(200, p.elo + eloDelta);
        const catPatch: Partial<PlayerProfile> =
          category === 'bullet'
            ? { bulletElo: Math.max(200, p.bulletElo + eloDelta) }
            : category === 'blitz'
            ? { blitzElo: Math.max(200, p.blitzElo + eloDelta) }
            : category === 'classical'
            ? { classicalElo: Math.max(200, p.classicalElo + eloDelta) }
            : { rapidElo: Math.max(200, p.rapidElo + eloDelta) };
        return {
          ...p,
          ...catPatch,
          elo: nextElo,
          peakElo: Math.max(p.peakElo, nextElo),
          wins: p.wins + (myScore === 1 ? 1 : 0),
          losses: p.losses + (myScore === 0 ? 1 : 0),
          draws: p.draws + (myScore === 0.5 ? 1 : 0),
          xp: p.xp + (myScore === 1 ? 75 : myScore === 0.5 ? 35 : 25),
          ratingHistory: [...p.ratingHistory.slice(-49), { date: Date.now(), elo: nextElo, category }],
          dailyChallenges: { ...p.dailyChallenges, playGameDone: true },
        };
      });
    },
    [persistProfileUpdate]
  );

  const handleAnalysisComplete = useCallback(
    (gameId: string, analysis: GameAnalysis) => {
      setGames((prev) => {
        const next = prev.map((g) => (g.id === gameId ? { ...g, analysis } : g));
        saveGames(next);
        return next;
      });

      const targetGame = games.find((g) => g.id === gameId);
      const isPlayerColor = (c: PieceColor) =>
        !targetGame || targetGame.playerColor === 'both' || targetGame.playerColor === c;

      // Count brilliant moves played by the user
      const brilliantCount = analysis.moves.filter(
        (m) => m.classification === 'brilliant' && isPlayerColor(m.color)
      ).length;

      // Auto-generate Personalized Weakness Exercises from real mistakes/blunders
      const newExercises: WeaknessExercise[] = analysis.moves
        .filter((m) => (m.classification === 'blunder' || m.classification === 'mistake') && isPlayerColor(m.color))
        .slice(0, 6)
        .map((m) => ({
          id: `wk_${gameId}_${m.ply}`,
          gameId,
          fen: m.fenBefore,
          sideToMove: m.color,
          blunderSan: m.san,
          bestMoveUci: m.bestMoveUci,
          bestMoveSan: m.bestMoveSan,
          winChanceLoss: m.winChanceLoss,
          explanationEn: m.explanationEn,
          explanationAr: m.explanationAr,
          solved: false,
          createdAt: Date.now(),
        }));

      if (newExercises.length > 0 && (!targetGame || !targetGame.isStudyGame)) {
        setWeaknesses((prev) => {
          const existingIds = new Set(prev.map((w) => w.id));
          const merged = [...newExercises.filter((w) => !existingIds.has(w.id)), ...prev];
          saveWeaknesses(merged);
          return merged;
        });
      }

      persistProfileUpdate((p) => ({
        ...p,
        gamesAnalyzed: p.gamesAnalyzed + 1,
        brilliantMoves: p.brilliantMoves + brilliantCount,
        xp: p.xp + 40,
        dailyChallenges: { ...p.dailyChallenges, analyzeGameDone: true },
      }));
    },
    [games, persistProfileUpdate]
  );

  const handlePuzzleSolved = useCallback(
    (puzzleId: string, category: PuzzleCategory) => {
      const isNew = !solvedPuzzles.includes(puzzleId);
      if (isNew) {
        const next = [...solvedPuzzles, puzzleId];
        setSolvedPuzzles(next);
        saveSolvedPuzzles(next);
      }
      persistProfileUpdate((p) => ({
        ...p,
        puzzlesSolved: isNew ? p.puzzlesSolved + 1 : p.puzzlesSolved,
        checkmatesSolved: isNew && category === 'checkmate' ? p.checkmatesSolved + 1 : p.checkmatesSolved,
        xp: p.xp + (isNew ? 35 : 5),
        dailyChallenges: { ...p.dailyChallenges, solvePuzzleDone: true },
      }));
    },
    [solvedPuzzles, persistProfileUpdate]
  );

  const handleWeaknessSolved = useCallback(
    (id: string) => {
      setWeaknesses((prev) => {
        const next = prev.map((w) => (w.id === id ? { ...w, solved: true } : w));
        saveWeaknesses(next);
        return next;
      });
      persistProfileUpdate((p) => ({ ...p, xp: p.xp + 25 }));
    },
    [persistProfileUpdate]
  );

  const handleDeleteGame = useCallback((gameId: string) => {
    setGames((prev) => {
      const next = prev.filter((g) => g.id !== gameId);
      saveGames(next);
      return next;
    });
  }, []);

  const handleImportGame = useCallback((game: SavedGame) => {
    setGames((prev) => {
      const next = [game, ...prev];
      saveGames(next);
      return next;
    });
  }, []);

  const handlePuzzleAttempt = useCallback((puzzleId: string, passed: boolean) => {
    setSpacedRepetition((prev) => {
      const existing = prev.find((i) => i.puzzleId === puzzleId);
      const updated = updateSpacedRepetition(existing, puzzleId, passed);
      const next = [...prev.filter((i) => i.puzzleId !== puzzleId), updated];
      saveSpacedRepetition(next);
      return next;
    });
  }, []);

  const handleSaveRepertoire = useCallback((entry: RepertoireEntry) => {
    setRepertoire((prev) => {
      if (prev.some((r) => r.id === entry.id)) return prev;
      const next = [entry, ...prev];
      saveRepertoire(next);
      return next;
    });
  }, []);

  const handleRemoveRepertoire = useCallback((id: string) => {
    setRepertoire((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveRepertoire(next);
      return next;
    });
  }, []);

  const handleCompleteLesson = useCallback(
    (lesson: AcademyLesson) => {
      const isNew = !completedLessons.includes(lesson.id);
      if (isNew) {
        const next = [...completedLessons, lesson.id];
        setCompletedLessons(next);
        saveCompletedLessons(next);
        persistProfileUpdate((p) => ({ ...p, xp: p.xp + lesson.xpReward }));
      }
    },
    [completedLessons, persistProfileUpdate]
  );

  const handlePuzzleRushBest = useCallback((score: number) => {
    setLearningMeta((prev) => {
      if (score <= prev.puzzleRushBest) return prev;
      const next = { ...prev, puzzleRushBest: score };
      saveLearningMeta(next);
      return next;
    });
  }, []);

  const handleMasterGuessResult = useCallback(
    (correct: boolean) => {
      setLearningMeta((prev) => {
        const next = {
          ...prev,
          guessMasterCorrect: prev.guessMasterCorrect + (correct ? 1 : 0),
          guessMasterTotal: prev.guessMasterTotal + 1,
        };
        saveLearningMeta(next);
        return next;
      });
      if (correct) persistProfileUpdate((p) => ({ ...p, xp: p.xp + 20 }));
    },
    [persistProfileUpdate]
  );

  const handleBlindfoldSolved = useCallback(() => {
    setLearningMeta((prev) => {
      const next = { ...prev, blindfoldSolved: prev.blindfoldSolved + 1 };
      saveLearningMeta(next);
      return next;
    });
    persistProfileUpdate((p) => ({ ...p, xp: p.xp + 25 }));
  }, [persistProfileUpdate]);

  const handleResetData = useCallback(() => {
    resetAllLocalData();
    const freshSettings = loadSettings();
    const freshProfile = loadProfile();
    const freshGames = loadGames();
    setSettings(freshSettings);
    setProfile(freshProfile);
    setGames(freshGames);
    setSolvedPuzzles([]);
    setWeaknesses([]);
    setRepertoire([]);
    setCompletedLessons([]);
    setSpacedRepetition([]);
    setLearningMeta(loadLearningMeta());
    setSelectedAnalysisGameId(freshGames[0]?.id ?? null);
    setSettingsOpen(false);
  }, []);

  const t = getCopy(settings.language);
  const isAr = settings.language === 'ar';

  const closeMenus = () => {
    setDrawerOpen(false);
    setMoreOpen(false);
  };

  const openSocial = (tab: 'leaderboard' | 'friends' | 'tournaments') => {
    closeMenus();
    setSocialInitialTab(tab);
    setSocialNavTick((n) => n + 1);
    setScreen('social');
  };

  const openTraining = (
    tab: 'puzzles' | 'openings' | 'academy' | 'tutor' | 'tools',
    opts?: { filter?: 'all' | 'daily' | 'rush'; tool?: 'guess' | 'blindfold' | 'tablebase' | 'dictionary' }
  ) => {
    closeMenus();
    setTrainingInitialTab(tab);
    if (opts?.filter) setTrainingInitialFilter(opts.filter);
    if (opts?.tool) setTrainingInitialTool(opts.tool);
    setTrainingNavTick((n) => n + 1);
    setScreen('training');
  };

  const openPlayAi = () => {
    closeMenus();
    (document.activeElement as HTMLElement | null)?.blur?.();
    document.body.dataset.state = 'playing';
    setMode('ai');
    setPracticeFen(undefined);
    setOnlineRoom(null);
    setScreen('play');
  };

  const openStartGame = () => {
    closeMenus();
    (document.activeElement as HTMLElement | null)?.blur?.();
    document.body.dataset.state = 'playing';
    setMode('ai');
    setPracticeFen(undefined);
    setOnlineRoom(null);
    setScreen('play');
  };

  const openAnalysis = (gid?: string) => {
    closeMenus();
    if (gid) setSelectedAnalysisGameId(gid);
    setScreen('analysis');
  };

  const sidebarQuickActions = [
    {
      id: 'play-online',
      label: isAr ? 'العب أونلاين' : 'Play Online',
      icon: Swords,
      accent: true,
      active: screen === 'social' && socialInitialTab === 'leaderboard',
      onClick: () => openSocial('leaderboard'),
    },
    {
      id: 'start-game',
      label: isAr ? 'ابدأ مباراة' : 'Start Game',
      icon: Play,
      accent: false,
      active: screen === 'play' && mode === 'local',
      onClick: openStartGame,
    },
    {
      id: 'tournaments',
      label: isAr ? 'البطولات' : 'Tournaments',
      icon: Trophy,
      accent: false,
      active: screen === 'social' && socialInitialTab === 'tournaments',
      onClick: () => openSocial('tournaments'),
    },
    {
      id: 'friends',
      label: isAr ? 'العب مع الأصدقاء' : 'Play with Friends',
      icon: Users,
      accent: false,
      active: screen === 'social' && socialInitialTab === 'friends',
      onClick: () => openSocial('friends'),
    },
    {
      id: 'computer',
      label: isAr ? 'العب ضد الكمبيوتر' : 'Play Against Computer',
      icon: Cpu,
      accent: false,
      active: screen === 'play' && mode === 'ai',
      onClick: openPlayAi,
    },
    {
      id: 'coach',
      label: isAr ? 'العب ضد المدرب الذكي' : 'Play Against AI Coach',
      icon: Sparkles,
      accent: false,
      active: screen === 'training' && trainingInitialTab === 'tutor',
      onClick: () => openTraining('tutor'),
    },
  ];

  const sidebarLinks = [
    {
      id: 'home',
      label: isAr ? 'الرئيسية' : 'Home',
      icon: Home,
      active: screen === 'home' || screen === 'title',
      onClick: () => {
        closeMenus();
        setScreen('home');
      },
    },
    {
      id: 'analysis',
      label: isAr ? 'تحليل المباريات' : 'Game Analysis',
      icon: BarChart3,
      active: screen === 'analysis',
      onClick: () => openAnalysis(),
    },
    {
      id: 'openings',
      label: isAr ? 'مكتبة الافتتاحيات' : 'Openings Library',
      icon: BookOpen,
      active: screen === 'training' && trainingInitialTab === 'openings',
      onClick: () => openTraining('openings'),
    },
    {
      id: 'profile',
      label: isAr ? 'الملف والإحصائيات' : 'Profile & Stats',
      icon: User,
      active: screen === 'profile',
      onClick: () => {
        closeMenus();
        setScreen('profile');
      },
    },
  ];

  const bottomNavItems = [
    {
      id: 'home',
      label: isAr ? 'الرئيسية' : 'Home',
      icon: Home,
      active: screen === 'home' || screen === 'title',
      onClick: () => {
        closeMenus();
        setScreen('home');
      },
    },
    {
      id: 'puzzles',
      label: isAr ? 'الألغاز' : 'Puzzles',
      icon: Puzzle,
      active: screen === 'training' && trainingInitialTab === 'puzzles',
      onClick: () => openTraining('puzzles', { filter: 'all' }),
    },
    {
      id: 'learn',
      label: isAr ? 'تعلّم' : 'Learn',
      icon: GraduationCap,
      active: screen === 'training' && (trainingInitialTab === 'academy' || trainingInitialTab === 'openings' || trainingInitialTab === 'tutor'),
      onClick: () => openTraining('academy'),
    },
    {
      id: 'watch',
      label: isAr ? 'شاهد' : 'Watch',
      icon: Eye,
      active: screen === 'training' && trainingInitialTab === 'tools',
      onClick: () => openTraining('tools', { tool: 'guess' }),
    },
    {
      id: 'more',
      label: isAr ? 'المزيد' : 'More',
      icon: MoreHorizontal,
      active: moreOpen || screen === 'analysis' || screen === 'social' || screen === 'profile',
      onClick: () => setMoreOpen((v) => !v),
    },
  ];

  const renderSidebarContent = (showCloseButton: boolean) => (
    <div className="flex flex-col h-full gap-4 p-3">
      {/* Brand header */}
      <div className="flex items-center justify-between px-2 pt-1 pb-2 border-b border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => {
            closeMenus();
            setScreen('home');
          }}
          className="font-display text-xl font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap cursor-pointer flex items-center gap-2"
        >
          <span className="w-7 h-7 rounded-md bg-[var(--accent-emerald)] text-[#061811] flex items-center justify-center text-sm font-black shrink-0">
            C
          </span>
          <span>{t.brand}</span>
        </button>

        {showCloseButton && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}
            className="w-8 h-8 rounded-md bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Primary Quick Actions (Exact 6 requested actions) */}
      <nav aria-label={isAr ? 'إجراءات سريعة' : 'Quick actions'} className="flex flex-col gap-1.5">
        <span className="px-2.5 text-[11px] font-medium text-[var(--text-secondary)]">
          {isAr ? 'إجراءات سريعة' : 'Quick Actions'}
        </span>
        {sidebarQuickActions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`w-full h-10 px-3 rounded-lg text-xs sm:text-[13px] font-semibold flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap text-start ${
                item.accent
                  ? 'bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-[#061811] font-bold shadow-sm'
                  : item.active
                  ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-primary)]/90 hover:bg-[var(--surface-elevated)]/80'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${item.accent ? 'text-[#061811]' : item.active ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-secondary)]'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Secondary App Sections */}
      <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col gap-1">
        {sidebarLinks.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`w-full h-9 px-3 rounded-lg text-xs sm:text-[13px] font-medium flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap text-start ${
                item.active
                  ? 'bg-[var(--surface-elevated)] text-[var(--accent-emerald)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]/70 hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bottom Appearance & Customization Actions */}
      <div className="mt-auto pt-3 border-t border-[var(--border-subtle)] flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => {
            closeMenus();
            setSettingsOpen(true);
          }}
          className="w-full h-9 px-3 rounded-lg bg-[var(--surface-elevated)]/80 hover:bg-[var(--surface-elevated)] text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors"
        >
          <Palette className="w-4 h-4 text-[var(--accent-emerald)] shrink-0" />
          <span className="truncate">{isAr ? 'المظهر والقطع المجانية' : 'Skins & Themes'}</span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setSettings((s) => ({ ...s, colorMode: s.colorMode === 'dark' ? 'light' : 'dark' }))}
            className="h-8 px-2 rounded-md bg-[var(--surface-elevated)]/55 hover:bg-[var(--surface-elevated)] text-[11px] font-medium flex items-center justify-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            {settings.colorMode === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{settings.colorMode === 'dark' ? (isAr ? 'فاتح' : 'Light') : (isAr ? 'داكن' : 'Dark')}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettings((s) => ({ ...s, language: s.language === 'en' ? 'ar' : 'en' }))}
            className="h-8 px-2 rounded-md bg-[var(--surface-elevated)]/55 hover:bg-[var(--surface-elevated)] text-[11px] font-medium flex items-center justify-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{settings.language === 'en' ? 'العربية' : 'English'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  const isFullscreenPlay = screen === 'play';

  return (
    <div className="min-h-[100dvh] flex bg-[var(--surface-canvas)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Desktop Persistent Left-Side Navigation Panel (hidden during active match) */}
      {!isFullscreenPlay && (
        <aside className="hidden lg:flex flex-col w-[244px] shrink-0 sticky top-0 h-[100dvh] pb-14 bg-[var(--surface-panel)] border-e border-[var(--border-subtle)] overflow-y-auto z-20">
          {renderSidebarContent(false)}
        </aside>
      )}

      {/* Mobile & Tablet Expandable Slide-Over Navigation Drawer */}
      {!isFullscreenPlay && drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[82vw] h-full bg-[var(--surface-panel)] border-e border-[var(--border-subtle)] shadow-2xl overflow-y-auto animate-drawer-in">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Right Workspace Column */}
      <div className={isFullscreenPlay ? 'flex-1 min-w-0 flex flex-col h-[100dvh] overflow-hidden' : 'flex-1 min-w-0 flex flex-col pb-16'}>
        {/* Compact Top Bar for Mobile / Tablet (hidden during active match) */}
        {!isFullscreenPlay && (
        <header className="lg:hidden sticky top-0 z-30 h-12 px-3 sm:px-5 flex items-center justify-between gap-3 bg-[var(--surface-panel)] border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={isAr ? 'فتح القائمة' : 'Open menu'}
              className="w-9 h-9 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                closeMenus();
                setScreen('home');
              }}
              className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.brand}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/60 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />
            <span>{t.navSettings}</span>
          </button>
        </header>
        )}

        {/* Main Active Workspace */}
        <main className={isFullscreenPlay ? 'flex-1 w-full h-full overflow-hidden' : 'flex-1 w-full'}>
          {(screen === 'home' || screen === 'title') && (
            <HomeView
              settings={settings}
              profile={profile}
              games={games}
              solvedPuzzleIds={solvedPuzzles}
              completedLessonsCount={completedLessons.length}
              puzzleRushBest={learningMeta.puzzleRushBest}
              onPlayOnline={() => openSocial('leaderboard')}
              onStartGame={openStartGame}
              onPlayComputer={openPlayAi}
              onOpenFriends={() => openSocial('friends')}
              onOpenDailyPuzzle={() => openTraining('puzzles', { filter: 'daily' })}
              onOpenPuzzleRush={() => openTraining('puzzles', { filter: 'rush' })}
              onOpenAcademy={() => openTraining('academy')}
              onOpenWatch={() => openTraining('tools', { tool: 'guess' })}
              onOpenCoach={() => openTraining('tutor')}
              onOpenAnalysis={openAnalysis}
              onOpenProfile={() => setScreen('profile')}
            />
          )}

          {screen === 'play' && (
            <PlayView
              settings={settings}
              profile={profile}
              mode={mode}
              timeControlId={timeControlId}
              aiId={aiId}
              playerSidePreference={playerSide}
              initialFen={practiceFen}
              onlineRoom={onlineRoom}
              onlineColor={onlineColor}
              onChangeMode={setMode}
              onChangeTimeControl={setTimeControlId}
              onChangeAi={setAiId}
              onChangeSide={setPlayerSide}
              onToggleSound={() => setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
              onGameFinished={handleGameFinished}
              onAnalyzeGame={(g) => {
                setSelectedAnalysisGameId(g.id);
                setScreen('analysis');
              }}
              onOpenOnline={() => openSocial('leaderboard')}
              onBackToTitle={() => setScreen('home')}
              onOnlineReset={() => {
                setOnlineRoom(null);
                setMode('ai');
              }}
            />
          )}

          {screen === 'analysis' && (
            <AnalysisView
              settings={settings}
              games={games}
              selectedGameId={selectedAnalysisGameId}
              onSelectGame={setSelectedAnalysisGameId}
              onAnalysisComplete={handleAnalysisComplete}
              onImportGame={handleImportGame}
              onBack={() => setScreen('home')}
            />
          )}

          {screen === 'training' && (
            <TrainingView
              settings={settings}
              profile={profile}
              solvedPuzzleIds={solvedPuzzles}
              weaknesses={weaknesses}
              repertoire={repertoire}
              completedLessons={completedLessons}
              spacedRepetition={spacedRepetition}
              puzzleRushBest={learningMeta.puzzleRushBest}
              initialTab={trainingInitialTab}
              initialPuzzleFilter={trainingInitialFilter}
              initialTool={trainingInitialTool}
              navTick={trainingNavTick}
              onPuzzleSolved={handlePuzzleSolved}
              onPuzzleAttempt={handlePuzzleAttempt}
              onPuzzleRushBest={handlePuzzleRushBest}
              onWeaknessSolved={handleWeaknessSolved}
              onSaveRepertoire={handleSaveRepertoire}
              onRemoveRepertoire={handleRemoveRepertoire}
              onCompleteLesson={handleCompleteLesson}
              onMasterGuessResult={handleMasterGuessResult}
              onBlindfoldSolved={handleBlindfoldSolved}
              onPracticeFen={(fen) => {
                setMode('ai');
                setOnlineRoom(null);
                setPracticeFen(fen);
                setScreen('play');
              }}
            />
          )}

          {screen === 'social' && (
            <SocialView
              settings={settings}
              profile={profile}
              initialTab={socialInitialTab}
              navTick={socialNavTick}
              onBack={() => setScreen('home')}
              onEnterOnlineGame={(room, color) => {
                setOnlineRoom(room);
                setOnlineColor(color);
                setMode('online');
                setPracticeFen(undefined);
                setScreen('play');
              }}
            />
          )}

          {screen === 'profile' && (
            <ProfileView
              settings={settings}
              profile={profile}
              games={games}
              completedLessonsCount={completedLessons.length}
              repertoireCount={repertoire.length}
              learningMeta={learningMeta}
              onRename={(name) => persistProfileUpdate((p) => ({ ...p, name }))}
              onReplayGame={(id) => {
                setSelectedAnalysisGameId(id);
                setScreen('analysis');
              }}
              onDeleteGame={handleDeleteGame}
              onOpenCommunity={() => openSocial('leaderboard')}
            />
          )}
        </main>
      </div>

      {/* More Menu Sheet (Triggered by Bottom Nav "More", hidden during active match) */}
      {!isFullscreenPlay && moreOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center pb-14 lg:pb-16">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMoreOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg mx-3 mb-2 rounded-2xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] shadow-2xl p-4 animate-sheet-up flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-bold">{isAr ? 'المزيد من المزايا' : 'More Features'}</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="w-7 h-7 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { label: isAr ? 'العب أونلاين' : 'Play Online', icon: Swords, fn: () => openSocial('leaderboard') },
                { label: isAr ? 'البطولات' : 'Tournaments', icon: Trophy, fn: () => openSocial('tournaments') },
                { label: isAr ? 'الأصدقاء' : 'Friends', icon: Users, fn: () => openSocial('friends') },
                { label: isAr ? 'التحليل المجاني' : 'Game Analysis', icon: BarChart3, fn: () => openAnalysis() },
                { label: isAr ? 'الافتتاحيات' : 'Openings', icon: BookOpen, fn: () => openTraining('openings') },
                { label: isAr ? 'المدرب الذكي' : 'AI Coach', icon: Sparkles, fn: () => openTraining('tutor') },
                { label: isAr ? 'الملف الشخصي' : 'Profile & Stats', icon: User, fn: () => { closeMenus(); setScreen('profile'); } },
                { label: isAr ? 'القطع والمظهر' : 'Skins & Themes', icon: Palette, fn: () => { closeMenus(); setSettingsOpen(true); } },
                {
                  label: settings.colorMode === 'dark' ? (isAr ? 'الوضع الفاتح' : 'Light Mode') : (isAr ? 'الوضع الداكن' : 'Dark Mode'),
                  icon: settings.colorMode === 'dark' ? Sun : Moon,
                  fn: () => setSettings((s) => ({ ...s, colorMode: s.colorMode === 'dark' ? 'light' : 'dark' })),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.fn}
                    className="p-3 rounded-xl bg-[var(--surface-elevated)]/70 hover:bg-[var(--surface-elevated)] text-xs font-semibold flex items-center gap-2 text-start cursor-pointer transition-colors"
                  >
                    <Icon className="w-4 h-4 text-[var(--accent-emerald)] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fixed 5-Section Bottom Navigation Bar (hidden during active match) */}
      {!isFullscreenPlay && (
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 h-14 grid grid-cols-5 items-center bg-[var(--surface-panel)] border-t border-[var(--border-subtle)] shadow-[0_-4px_16px_rgba(0,0,0,0.2)]"
        aria-label="Primary bottom navigation"
      >
        {bottomNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`flex flex-col items-center justify-center gap-1 h-full cursor-pointer transition-colors ${
                item.active ? 'text-[var(--accent-emerald)] font-semibold' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-none whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
      )}

      {/* Settings / Customization Modal */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onResetData={handleResetData}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
