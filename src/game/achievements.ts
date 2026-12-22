import { AchievementDef, PlayerProfile } from './types';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-win',
    titleEn: 'First Victory',
    titleAr: 'الانتصار الأول',
    descEn: 'Win your first chess game.',
    descAr: 'اربح مباراتك الأولى في الشطرنج.',
    xpReward: 100,
    icon: 'trophy',
  },
  {
    id: 'five-wins',
    titleEn: 'Rising Competitor',
    titleAr: 'منافس صاعد',
    descEn: 'Win 5 games against AI or real opponents.',
    descAr: 'اربح 5 مباريات ضد الذكاء الاصطناعي أو لاعبين حقيقيين.',
    xpReward: 250,
    icon: 'flame',
  },
  {
    id: 'analyst',
    titleEn: 'Deep Analyst',
    titleAr: 'محلل عميق',
    descEn: 'Analyze a completed game with Stockfish 19.',
    descAr: 'حلّل مباراة مكتملة باستخدام ستوكفيش 19.',
    xpReward: 120,
    icon: 'brain',
  },
  {
    id: 'puzzle-solver',
    titleEn: 'Sharp Eye',
    titleAr: 'عين حادة',
    descEn: 'Solve 3 tactical puzzles.',
    descAr: 'حل 3 ألغاز تكتيكية بنجاح.',
    xpReward: 150,
    icon: 'target',
  },
  {
    id: 'checkmate-hunter',
    titleEn: 'Checkmate Artist',
    titleAr: 'فنان كش مات',
    descEn: 'Complete 2 checkmate challenges.',
    descAr: 'أكمل تحديَين لكش مات.',
    xpReward: 180,
    icon: 'crown',
  },
  {
    id: 'brilliant-mind',
    titleEn: 'Brilliant Mind',
    titleAr: 'عقل بارع',
    descEn: 'Play a Brilliant (!!) move verified by Stockfish.',
    descAr: 'العب نقلة بارعة (!!) يعتمدها ستوكفيش.',
    xpReward: 300,
    icon: 'zap',
  },
  {
    id: 'streak-3',
    titleEn: 'Daily Discipline',
    titleAr: 'انضباط يومي',
    descEn: 'Reach a 3-day training streak.',
    descAr: 'حافظ على سلسلة تدريب لمدة 3 أيام متتالية.',
    xpReward: 200,
    icon: 'shield',
  },
  {
    id: 'elo-1400',
    titleEn: 'Club Contender',
    titleAr: 'متحدّي النادي',
    descEn: 'Reach a 1400+ ELO rating.',
    descAr: 'صل إلى تصنيف 1400 نقطة إيلو أو أكثر.',
    xpReward: 350,
    icon: 'award',
  },
  {
    id: 'scholar',
    titleEn: 'Student of Theory',
    titleAr: 'طالب النظرية',
    descEn: 'Analyze 5 games to master your weaknesses.',
    descAr: 'حلّل 5 مباريات لإتقان نقاط ضعفك.',
    xpReward: 280,
    icon: 'book',
  },
  {
    id: 'puzzle-master',
    titleEn: 'Tactics Virtuoso',
    titleAr: 'براعة التكتيك',
    descEn: 'Solve 10 tactical puzzles.',
    descAr: 'حل 10 ألغاز تكتيكية.',
    xpReward: 400,
    icon: 'star',
  },
];

export function computeLevelFromXp(xp: number): { level: number; currentXp: number; neededXp: number } {
  let level = 1;
  let remaining = Math.max(0, xp);
  let needed = 200;
  while (remaining >= needed) {
    remaining -= needed;
    level++;
    needed = Math.round(200 + (level - 1) * 120);
  }
  return { level, currentXp: remaining, neededXp: needed };
}

export function evaluateNewAchievements(profile: PlayerProfile): { unlocked: string[]; xpGained: number } {
  const existing = new Set(profile.unlockedAchievements);
  const newlyUnlocked: string[] = [];
  let xpGained = 0;

  const check = (id: string, condition: boolean) => {
    if (condition && !existing.has(id)) {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) {
        newlyUnlocked.push(id);
        xpGained += def.xpReward;
      }
    }
  };

  check('first-win', profile.wins >= 1);
  check('five-wins', profile.wins >= 5);
  check('analyst', profile.gamesAnalyzed >= 1);
  check('scholar', profile.gamesAnalyzed >= 5);
  check('puzzle-solver', profile.puzzlesSolved >= 3);
  check('puzzle-master', profile.puzzlesSolved >= 10);
  check('checkmate-hunter', profile.checkmatesSolved >= 2);
  check('brilliant-mind', profile.brilliantMoves >= 1);
  check('streak-3', profile.streak >= 3);
  check('elo-1400', profile.peakElo >= 1400);

  return { unlocked: newlyUnlocked, xpGained };
}
