import { DictionaryTerm, EndgamePreset, MasterGameGuess, PlayerProfile } from './types';

/**
 * Genuine historical master games for Guess the Move.
 * Every move list is strictly verified legal via chess.js in chessRules.test.ts.
 */
export const MASTER_GAMES: MasterGameGuess[] = [
  {
    id: 'mg-opera',
    titleEn: 'The Opera Game (Morphy, 1858)',
    titleAr: 'مباراة الأوبرا (مورفي، 1858)',
    white: 'Paul Morphy',
    black: 'Duke Karl & Count Isouard',
    year: 1858,
    event: 'Paris Opera',
    result: '1-0',
    heroColor: 'w',
    movesSan: [
      'e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5',
      'Bc4', 'Nf6', 'Qb3', 'Qe7', 'Nc3', 'c6', 'Bg5', 'b5', 'Nxb5', 'cxb5',
      'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8', 'Rxd7', 'Rxd7', 'Rd1', 'Qe6',
      'Bxd7+', 'Nxd7', 'Qb8+', 'Nxb8', 'Rd8#',
    ],
    keyPlies: [18, 22, 24, 30, 32], // Nxb5!, O-O-O!, Rxd7!, Qb8+!, Rd8#
    notesEn: 'A textbook lesson in rapid development, central attack, and sacrificing material for checkmate.',
    notesAr: 'درس مثالي في التطوير السريع والهجوم المركزي والتضحية لصناعة كش مات.',
  },
  {
    id: 'mg-legal',
    titleEn: "Légal's Immortal Trap (1750)",
    titleAr: 'فخ ليغال الخالد (1750)',
    white: 'Sire de Légal',
    black: 'Saint Brie',
    year: 1750,
    event: 'Café de la Régence, Paris',
    result: '1-0',
    heroColor: 'w',
    movesSan: ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6', 'Nxe5', 'Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'],
    keyPlies: [8, 10, 12], // Nxe5!, Bxf7+!, Nd5#
    notesEn: 'Never trust a pin carelessly: Légal sacrificed his queen to deliver mate in two!',
    notesAr: 'لا تثق بالتثبيت دون حساب: ضحى ليغال بوزيره ليحقق كش مات في نقلتين!',
  },
  {
    id: 'mg-evergreen',
    titleEn: 'The Immortal Queen Sacrifice Finish',
    titleAr: 'مباراة الفوز الأسطورية',
    white: 'Adolf Anderssen',
    black: 'Lionel Kieseritzky',
    year: 1851,
    event: 'London (Immortal Game)',
    result: '1-0',
    heroColor: 'w',
    movesSan: [
      'e4', 'e5', 'f4', 'exf4', 'Bc4', 'Qh4+', 'Kf1', 'b5', 'Bxb5', 'Nf6',
      'Nf3', 'Qh6', 'd3', 'Nh5', 'Nh4', 'Qg5', 'Nf5', 'c6', 'g4', 'Nf6',
      'Rg1', 'cxb5', 'h4', 'Qg6', 'h5', 'Qg5', 'Qf3', 'Ng8', 'Bxf4', 'Qf6',
      'Nc3', 'Bc5', 'Nd5', 'Qxb2', 'Bd6', 'Bxg1', 'e5', 'Qxa1+', 'Ke2', 'Na6',
      'Nxg7+', 'Kd8', 'Qf6+', 'Nxf6', 'Be7#',
    ],
    keyPlies: [40, 42, 44], // Nxg7+!, Qf6+!, Be7#
    notesEn: 'Anderssen sacrificed both rooks, a bishop, and his queen to checkmate with just two knights and a bishop.',
    notesAr: 'ضحى أندرسن بالرخين والفيل والوزير ليحقق كش مات بقطعتين خفيفتين فقط!',
  },
];

/**
 * Curated Endgame Tablebase Presets — analyzed LIVE by Stockfish 19 (never fake W/D/L results).
 */
export const ENDGAME_PRESETS: EndgamePreset[] = [
  {
    id: 'eg-krk',
    titleEn: 'King & Rook vs King',
    titleAr: 'ملك ورخ ضد ملك',
    fen: '4k3/8/8/8/8/8/4K3/7R w - - 0 1',
    objectiveEn: 'Force checkmate by cutting off the enemy king and advancing yours.',
    objectiveAr: 'احصر ملك الخصم بالرخ وتقدّم بملكك لتنفيذ كش مات.',
    difficulty: 'beginner',
  },
  {
    id: 'eg-kqk',
    titleEn: 'King & Queen vs King',
    titleAr: 'ملك ووزير ضد ملك',
    fen: '4k3/8/8/8/8/8/4K3/3Q4 w - - 0 1',
    objectiveEn: 'Avoid stalemate and box the Black king onto the edge rank.',
    objectiveAr: 'تجنب البات (التعادل) وحاصر الملك الأسود على الحافة.',
    difficulty: 'beginner',
  },
  {
    id: 'eg-lucena',
    titleEn: 'Lucena Position (Winning Rook Ending)',
    titleAr: 'وضعية لوسينا (نهاية رخ رابحة)',
    fen: '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1',
    objectiveEn: 'Build a bridge along the 4th rank with Re4 to shield the king from checks.',
    objectiveAr: 'ابنِ الجسر على الصف الرابع بـ Re4 لحماية ملكك من الكش.',
    difficulty: 'advanced',
  },
  {
    id: 'eg-philidor',
    titleEn: 'Philidor Position (Drawing Defense)',
    titleAr: 'وضعية فيليدور (دفاع التعادل)',
    fen: '4k3/8/8/4P3/4K3/2r5/8/5R2 b - - 0 1',
    objectiveEn: 'Keep the rook active on the 6th rank to deny White’s king shelter.',
    objectiveAr: 'أبقِ رخك على الصف السادس لمنع ملك الأبيض من التقدم.',
    difficulty: 'advanced',
  },
  {
    id: 'eg-opposition',
    titleEn: 'Key Squares & Opposition',
    titleAr: 'المربعات المفتاحية والمقابلة',
    fen: '8/8/4k3/8/4K3/4P3/8/8 w - - 0 1',
    objectiveEn: 'Seize opposition and outflank Black’s king to promote the e-pawn.',
    objectiveAr: 'استولِ على المقابلة والتفّ حول ملك الأسود لترقية البيدق.',
    difficulty: 'intermediate',
  },
  {
    id: 'eg-qvr',
    titleEn: 'Queen vs Rook Endgame',
    titleAr: 'وزير ضد رخ',
    fen: '4k3/4r3/8/8/8/8/4K3/3Q4 w - - 0 1',
    objectiveEn: 'Use forks and triangulation to separate the rook from its king.',
    objectiveAr: 'استخدم الشوكات لفصل الرخ عن ملكه.',
    difficulty: 'advanced',
  },
];

/**
 * Searchable Bilingual Chess Dictionary (EN / AR).
 */
export const CHESS_DICTIONARY: DictionaryTerm[] = [
  { id: 'd-castling', termEn: 'Castling', termAr: 'التبييت', category: 'rules', defEn: 'A special king-and-rook move done once per game to tuck the king away safely and activate the rook.', defAr: 'نقلة خاصة بالملك والرخ تُنفذ مرة واحدة لحماية الملك وتنشيط الرخ.' },
  { id: 'd-enpassant', termEn: 'En Passant', termAr: 'الأخذ بالتجاوز', category: 'rules', defEn: 'Special pawn capture allowing a pawn on the 5th rank to capture an adjacent enemy pawn that just jumped two squares.', defAr: 'أسر خاص للبيدق يسمح بأخذ بيدق الخصم الذي تحرك خطوتين متجاوزاً مربع المراقبة.' },
  { id: 'd-stalemate', termEn: 'Stalemate', termAr: 'التعادل (بات)', category: 'rules', defEn: 'Draw occurring when the player to move has no legal moves and their king is NOT in check.', defAr: 'تعادل يحدث عندما لا يملك اللاعب الذي عليه الدور أي نقلة قانونية وليس ملكه في كش.' },
  { id: 'd-promotion', termEn: 'Promotion', termAr: 'الترقية', category: 'rules', defEn: 'Transforming a pawn that reaches the 8th rank (1st for Black) into a Queen, Rook, Bishop, or Knight.', defAr: 'تحويل البيدق عند وصوله للصف الأخير إلى وزير أو رخ أو فيل أو حصان.' },
  { id: 'd-fork', termEn: 'Fork', termAr: 'الشوكة', category: 'tactic', defEn: 'A single move attacking two or more valuable enemy pieces simultaneously.', defAr: 'نقلة واحدة تهاجم قطعتين أو أكثر للخصم في الوقت نفسه.' },
  { id: 'd-pin', termEn: 'Pin', termAr: 'التثبيت', category: 'tactic', defEn: 'Attacking a piece that cannot move because a more valuable piece (or the king) sits directly behind it.', defAr: 'مهاجمة قطعة لا تستطيع التحرك لوجود قطعة أغلى أو الملك خلفها.' },
  { id: 'd-skewer', termEn: 'Skewer', termAr: 'السيخ', category: 'tactic', defEn: 'A reverse pin: attacking a high-value piece first so when it moves, a piece behind it falls.', defAr: 'عكس التثبيت: مهاجمة قطعة عالية القيمة لإجبارها على الابتعاد وكشف القطعة خلفها.' },
  { id: 'd-discovered', termEn: 'Discovered Attack', termAr: 'هجوم مكشوف', category: 'tactic', defEn: 'Moving one piece out of the way to reveal a deadly line attack from a piece behind it.', defAr: 'تحريك قطعة لإفساح المجال لهجوم قطعة أخرى خلفها.' },
  { id: 'd-deflection', termEn: 'Deflection', termAr: 'الصرف', category: 'tactic', defEn: 'Forcing an overworked defending piece away from a critical square or mating threat.', defAr: 'إجبار قطعة مدافعة على مغادرة موقعها الحساس.' },
  { id: 'd-decoy', termEn: 'Decoy', termAr: 'الاستدراج', category: 'tactic', defEn: 'Luring an enemy king or piece onto a terrible square using a sacrifice.', defAr: 'استدراج الملك أو قطعة للخصم نحو مربع قاتل باستخدام تضحية.' },
  { id: 'd-zugzwang', termEn: 'Zugzwang', termAr: 'زوغزفانغ (إجبار النقلة)', category: 'endgame', defEn: 'A position where every legal move worsens your own situation; passing would save you, if allowed.', defAr: 'وضعية تكون فيها أي نقلة قانونية سيئة ومُضرة بصاحبها.' },
  { id: 'd-opposition', termEn: 'Opposition', termAr: 'المقابلة', category: 'endgame', defEn: 'Two kings standing facing each other with one square between them; the side NOT to move holds the advantage.', defAr: 'وقوف الملكين متقابلين يفصل بينهما مربع واحد في نهاية البيادق.' },
  { id: 'd-passed', termEn: 'Passed Pawn', termAr: 'بيدق سالك', category: 'endgame', defEn: 'A pawn with no enemy pawns blocking it or guarding adjacent squares on its path to promotion.', defAr: 'بيدق لا يعترض طريقه أي بيدق للخصم نحو صف الترقية.' },
  { id: 'd-luft', termEn: 'Luft', termAr: 'لوفت (منفذ هروب)', category: 'strategy', defEn: 'An escape square created by pushing a castled pawn (h3/g3) to prevent back-rank checkmate.', defAr: 'فتح مربع هروب للملك أمام البيادق لمنع كش مات الصف الخلفي.' },
  { id: 'd-fianchetto', termEn: 'Fianchetto', termAr: 'فيانكيتو', category: 'opening', defEn: 'Developing a bishop to g2/b2 (or g7/b7) to control the longest central diagonals.', defAr: 'تطوير الفيل إلى g2/b2 أو g7/b7 للسيطرة على الأوتار الطويلة.' },
  { id: 'd-gambit', termEn: 'Gambit', termAr: 'غامبيت', category: 'opening', defEn: 'An opening sacrifice (usually a pawn) aimed at rapid development, open files, and attacking initiative.', defAr: 'تضحية افتتاحية غالباً ببيدق مقابل تطوير سريع ومبادرة هجومية.' },
  { id: 'd-tempo', termEn: 'Tempo', termAr: 'إيقاع (تيمبو)', category: 'strategy', defEn: 'A single move of time; gaining a tempo means forcing your opponent to waste a move retreating.', defAr: 'وحدة زمنية تعادل نقلة واحدة؛ كسب التيمبو يضغط على الخصم.' },
  { id: 'd-outpost', termEn: 'Outpost', termAr: 'مربع ارتكاز', category: 'strategy', defEn: 'A protected square (usually 4th–6th rank) where a knight cannot be attacked by enemy pawns.', defAr: 'مربع محمي لا تستطيع بيادق الخصم مهاجمته، مثالي لتثبيت الحصان.' },
  { id: 'd-prophylaxis', termEn: 'Prophylaxis', termAr: 'الوقاية الاستراتيجية', category: 'strategy', defEn: 'Preventing your opponent’s main plan or tactical idea before it can happen.', defAr: 'منع خطة الخصم أو تهديده قبل حدوثه.' },
  { id: 'd-isolated', termEn: 'Isolated Pawn', termAr: 'بيدق معزول', category: 'strategy', defEn: 'A pawn with no friendly pawns on either adjacent file, making it harder to defend long term.', defAr: 'بيدق بلا بيادق صديقة على الأعمدة المجاورة.' },
  { id: 'd-exchange', termEn: 'The Exchange', termAr: 'الفرق', category: 'strategy', defEn: 'Trading a rook (5) for a minor piece (3); winning the exchange gains +2 points.', defAr: 'تبادل رخ مقابل قطعة صغيرة (فيل أو حصان).' },
  { id: 'd-zwischenzug', termEn: 'Zwischenzug', termAr: 'نقلة بينية', category: 'tactic', defEn: 'An unexpected intermediate forcing move (like a check) slipped in before an expected recapture.', defAr: 'نقلة إجبارية مفاجئة تُلعب قبل الاستعادة المتوقعة.' },
  { id: 'd-eco', termEn: 'ECO Code', termAr: 'رمز ECO', category: 'opening', defEn: 'Standard Encyclopedia of Chess Openings classification from A00 to E99.', defAr: 'التصنيف العالمي القياسي لافتتاحيات الشطرنج من A00 إلى E99.' },
  { id: 'd-triangulation', termEn: 'Triangulation', termAr: 'التثليث', category: 'endgame', defEn: 'Moving your king in a triangle to lose a tempo and pass the turn to the opponent in zugzwang.', defAr: 'تحريك الملك على شكل مثلث لتمرير الدور للخصم في وضعية إجبارية.' },
];

export interface StudyTask {
  id: string;
  titleEn: string;
  titleAr: string;
  durationMin: number;
  targetTab: 'puzzles' | 'academy' | 'openings' | 'journey' | 'tools';
  done: boolean;
}

export function buildDailyStudyPlan(
  profile: PlayerProfile,
  completedLessonsCount: number,
  weaknessesCount: number
): StudyTask[] {
  const isBeginner = profile.elo < 1100;
  return [
    {
      id: 'sp-puzzle',
      titleEn: isBeginner ? 'Solve 2 tactical checkmate puzzles' : 'Warm up with Puzzle Rush or daily tactics',
      titleAr: isBeginner ? 'حل لغزين من ألغاز كش مات' : 'إحماء مع سباق الألغاز أو التكتيك اليومي',
      durationMin: 5,
      targetTab: 'puzzles',
      done: profile.dailyChallenges.solvePuzzleDone,
    },
    {
      id: 'sp-academy',
      titleEn: completedLessonsCount < 12 ? `Complete Academy Stage ${Math.min(12, completedLessonsCount + 1)}` : 'Replay an expert Academy exercise',
      titleAr: completedLessonsCount < 12 ? `أكمل المرحلة ${Math.min(12, completedLessonsCount + 1)} في الأكاديمية` : 'أعد تدريب مرحلة خبير بالأكاديمية',
      durationMin: 7,
      targetTab: 'academy',
      done: false,
    },
    {
      id: 'sp-opening',
      titleEn: weaknessesCount > 0 ? 'Drill your personal mistake queue' : 'Explore & save 1 opening line to Repertoire',
      titleAr: weaknessesCount > 0 ? 'راجع قائمة أخطائك الشخصية' : 'استكشف واحفظ افتتاحاً في جعبتك',
      durationMin: 5,
      targetTab: 'openings',
      done: false,
    },
    {
      id: 'sp-tools',
      titleEn: 'Practice 1 Endgame Tablebase position',
      titleAr: 'تدرّب على وضعية نهايات بالمحرك',
      durationMin: 5,
      targetTab: 'tools',
      done: false,
    },
  ];
}

/**
 * Free built-in offline tutor guidance (runs with zero paid keys!).
 * Complements live Gemini API when GEMINI_API_KEY is configured on the server.
 */
export function buildOfflineTutorReply(
  question: string,
  language: 'en' | 'ar',
  profile: PlayerProfile,
  completedLessonsCount: number,
  weaknessesCount: number
): string {
  const q = question.toLowerCase();
  const isAr = language === 'ar';

  if (q.includes('opening') || q.includes('افتتاح')) {
    return isAr
      ? `لتقييمك الحالي (${profile.elo})، ركّز على القواعد الذهبية الثلاث: السيطرة على الوسط، التطوير السريع للأحصنة والفيلة، والتبييت المبكر. أنصحك بدراسة الافتتاح الإيطالي (C50) للأبيض ودفاع كارو-كان (B10) للأسود داخل مكتبة الافتتاحيات.`
      : `At your ${profile.elo} rating, prioritize the three golden rules: control e4/d4, develop knights and bishops once each, and castle before move 10. Try saving the Italian Game (C50) for White and Caro-Kann (B10) for Black in your Repertoire Builder.`;
  }

  if (q.includes('endgame') || q.includes('نهاية') || q.includes('نهايات')) {
    return isAr
      ? `في النهايات يتحول الملك إلى قطعة هجومية! افتح أداة قاعدة بيانات النهايات وجرّب "ملك ورخ ضد ملك" ثم "وضعية لوسينا". حاول الوصول دائماً إلى المقابلة المباشرة قبل دفع البيادق.`
      : `In the endgame your king becomes an active fighter! Open the Endgame Tablebase tool and drill K+R vs K, Opposition, and the Lucena position. Check Stockfish 19’s live lines after each attempt.`;
  }

  if (q.includes('mistake') || q.includes('blunder') || q.includes('lose') || q.includes('خطأ') || q.includes('خسرت')) {
    return isAr
      ? weaknessesCount > 0
        ? `لديك حالياً ${weaknessesCount} مواقف مأخوذة من أخطائك الفعلية! قبل كل نقلة طبّق فحص CCT (الكش، الأسر، التهديد) وتأكد أن القطعة التي ستحركها غير محمية لهدف أهم.`
        : `لتحليل أخطائك بدقة، العب مباراة ثم اضغط "حلّل باستخدام ستوكفيش 19" في شاشة التحليل. ستتحول كل أخطائك تلقائياً إلى تمارين شخصية لك.`
      : weaknessesCount > 0
      ? `You have ${weaknessesCount} real mistake positions saved from your games! Run the CCT checklist before every move (Checks, Captures, Threats) and drill your Weaknesses queue to turn blunders into habits.`
      : `Play a game and run free Stockfish 19 analysis in the Analysis tab. Every blunder or mistake will automatically become a personalized exercise for you to master.`;
  }

  if (q.includes('next') || q.includes('study') || q.includes('plan') || q.includes('خطة') || q.includes('التالي')) {
    return isAr
      ? `توصية دراستك التالية (المستوى ${profile.level}، أكملت ${completedLessonsCount}/12 درساً): 1) 5 دقائق سباق ألغاز. 2) أكمل المرحلة ${Math.min(12, completedLessonsCount + 1)} في الأكاديمية. 3) خض مباراة واحدة وحلّلها بستوكفيش 19 مجاناً.`
      : `Recommended next session (Level ${profile.level}, ${completedLessonsCount}/12 lessons complete): 1) 5 min of Puzzle Rush or Spaced Repetition. 2) Tackle Academy Stage ${Math.min(12, completedLessonsCount + 1)}. 3) Play one Rapid game and review it with free Stockfish 19 analysis.`;
  }

  return isAr
    ? `تصنيفك الحالي ${profile.elo} وأنجزت ${profile.puzzlesSolved} لغزاً و ${completedLessonsCount}/12 درساً في الأكاديمية. اسألني عن الافتتاحيات أو النهايات أو كيفية تقليل الأخطاء أو خطتك الدراسية القادمة! (للحصول على محادثة ذكاء اصطناعي مباشرة أضف GEMINI_API_KEY في الإعدادات.)`
    : `You're currently ${profile.elo} ELO with ${profile.puzzlesSolved} puzzles solved and ${completedLessonsCount}/12 Academy stages complete. Ask me about openings, endgames, blunder prevention, or what to study next! (Configure GEMINI_API_KEY in Secrets to enable live generative Grandmaster tutoring.)`;
}
