import { AIProfile, BoardThemeId, TimeControl } from './types';

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  nameAr: string;
  light: string;
  dark: string;
  lastMoveLight: string;
  lastMoveDark: string;
  coordLight: string;
  coordDark: string;
  frameBorder: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'emerald',
    name: 'Tournament Emerald',
    nameAr: 'الزمردي الكلاسيكي',
    light: '#e8ecd8',
    dark: '#4a7659',
    lastMoveLight: '#d8e37f',
    lastMoveDark: '#8ba84b',
    coordLight: '#4a7659',
    coordDark: '#e8ecd8',
    frameBorder: '#243c2e',
  },
  {
    id: 'walnut',
    name: 'Classic Walnut',
    nameAr: 'الجوز الفاخر',
    light: '#ebd7b9',
    dark: '#8d6240',
    lastMoveLight: '#e6d07a',
    lastMoveDark: '#b89443',
    coordLight: '#8d6240',
    coordDark: '#ebd7b9',
    frameBorder: '#472e1b',
  },
  {
    id: 'slate',
    name: 'Nordic Slate',
    nameAr: 'الرمادي الحديث',
    light: '#dce2e6',
    dark: '#586975',
    lastMoveLight: '#b9d6e8',
    lastMoveDark: '#6997b5',
    coordLight: '#586975',
    coordDark: '#dce2e6',
    frameBorder: '#2c373f',
  },
  {
    id: 'marble',
    name: 'Imperial Marble',
    nameAr: 'الرخام الإمبراطوري',
    light: '#eeece8',
    dark: '#7f786e',
    lastMoveLight: '#e2d79c',
    lastMoveDark: '#a6985f',
    coordLight: '#6b655c',
    coordDark: '#eeece8',
    frameBorder: '#3b3733',
  },
  {
    id: 'ocean',
    name: 'Deep Aegean',
    nameAr: 'أزرق إيجة',
    light: '#dfecf2',
    dark: '#3e6d8a',
    lastMoveLight: '#b3e3d3',
    lastMoveDark: '#4f9e95',
    coordLight: '#3e6d8a',
    coordDark: '#dfecf2',
    frameBorder: '#1f394a',
  },
  {
    id: 'sandstone',
    name: 'Desert Sandstone',
    nameAr: 'رمال الصحراء',
    light: '#f0e2c9',
    dark: '#a97952',
    lastMoveLight: '#e8c96b',
    lastMoveDark: '#c79740',
    coordLight: '#8d613e',
    coordDark: '#f0e2c9',
    frameBorder: '#573b24',
  },
  {
    id: 'midnight',
    name: 'Midnight Charcoal',
    nameAr: 'فحم منتصف الليل',
    light: '#b8c0c4',
    dark: '#38444a',
    lastMoveLight: '#91c9b3',
    lastMoveDark: '#2f7a62',
    coordLight: '#2e393e',
    coordDark: '#cfd6d9',
    frameBorder: '#1b2226',
  },
  {
    id: 'rose',
    name: 'Ivory Rose',
    nameAr: 'العاج والورد',
    light: '#f4ebe8',
    dark: '#9c6c6c',
    lastMoveLight: '#edd498',
    lastMoveDark: '#c29357',
    coordLight: '#7e5252',
    coordDark: '#f4ebe8',
    frameBorder: '#4c2e2e',
  },
];

export const HIGHLIGHT_PRESETS = [
  { id: 'classic', labelEn: 'Classic', labelAr: 'كلاسيكي', light: '#e6d87a', dark: '#9bb34c', selectedLight: '#b9dc9e', selectedDark: '#4fa377' },
  { id: 'emerald', labelEn: 'Emerald', labelAr: 'زمردي', light: '#bce5cc', dark: '#469e74', selectedLight: '#9ee0bb', selectedDark: '#2ea577' },
  { id: 'amber', labelEn: 'Amber', labelAr: 'عنبر', light: '#f4d590', dark: '#c78c3a', selectedLight: '#f6d27a', selectedDark: '#d99a2b' },
  { id: 'sky', labelEn: 'Sky', labelAr: 'سماوي', light: '#b8dcf0', dark: '#548eb8', selectedLight: '#9fd0ee', selectedDark: '#3d80b0' },
] as const;

export const BACKGROUND_THEMES = [
  { id: 'forest', labelEn: 'Forest', labelAr: 'غابة', swatchDark: '#0e1416', swatchLight: '#f4f5f2' },
  { id: 'midnight', labelEn: 'Midnight', labelAr: 'ليلي', swatchDark: '#0d1018', swatchLight: '#f1f3f8' },
  { id: 'warm', labelEn: 'Warm', labelAr: 'دافئ', swatchDark: '#161210', swatchLight: '#f7f3ee' },
  { id: 'pure', labelEn: 'Slate', labelAr: 'رمادي نقي', swatchDark: '#121416', swatchLight: '#f5f6f7' },
] as const;

export function resolveBoardColors(
  themeId: BoardThemeId,
  customLight: string,
  customDark: string,
  highlightStyle: 'classic' | 'emerald' | 'amber' | 'sky' = 'classic'
): BoardTheme & { selectedLight: string; selectedDark: string } {
  const base =
    themeId === 'custom'
      ? {
          id: 'custom' as const,
          name: 'Custom',
          nameAr: 'مخصص',
          light: customLight || '#ebd7b9',
          dark: customDark || '#586975',
          lastMoveLight: '#d8e37f',
          lastMoveDark: '#8ba84b',
          coordLight: customDark || '#586975',
          coordDark: customLight || '#ebd7b9',
          frameBorder: '#28363a',
        }
      : BOARD_THEMES.find((t) => t.id === themeId) ?? BOARD_THEMES[0];

  const hl = HIGHLIGHT_PRESETS.find((h) => h.id === highlightStyle);
  if (!hl) {
    return { ...base, selectedLight: '#b9dc9e', selectedDark: '#4fa377' };
  }
  return {
    ...base,
    lastMoveLight: highlightStyle === 'classic' ? base.lastMoveLight : hl.light,
    lastMoveDark: highlightStyle === 'classic' ? base.lastMoveDark : hl.dark,
    selectedLight: hl.selectedLight,
    selectedDark: hl.selectedDark,
  };
}

export function getTimeControlCategory(timeControlId: string): 'bullet' | 'blitz' | 'rapid' | 'classical' | 'unlimited' {
  return TIME_CONTROLS.find((t) => t.id === timeControlId)?.category ?? 'rapid';
}

export const TIME_CONTROLS: TimeControl[] = [
  { id: 'bullet-1-0', label: '1+0 Bullet', labelAr: '1+0 سريع جداً', category: 'bullet', initialMs: 60_000, incrementMs: 0 },
  { id: 'bullet-2-1', label: '2+1 Bullet', labelAr: '2+1 سريع جداً', category: 'bullet', initialMs: 120_000, incrementMs: 1_000 },
  { id: 'blitz-3-0', label: '3+0 Blitz', labelAr: '3+0 خاطف', category: 'blitz', initialMs: 180_000, incrementMs: 0 },
  { id: 'blitz-3-2', label: '3+2 Blitz', labelAr: '3+2 خاطف', category: 'blitz', initialMs: 180_000, incrementMs: 2_000 },
  { id: 'blitz-5-0', label: '5+0 Blitz', labelAr: '5+0 خاطف', category: 'blitz', initialMs: 300_000, incrementMs: 0 },
  { id: 'rapid-10-0', label: '10+0 Rapid', labelAr: '10+0 سريع', category: 'rapid', initialMs: 600_000, incrementMs: 0 },
  { id: 'rapid-15-10', label: '15+10 Rapid', labelAr: '15+10 سريع', category: 'rapid', initialMs: 900_000, incrementMs: 10_000 },
  { id: 'classical-30-0', label: '30+0 Classical', labelAr: '30+0 كلاسيكي', category: 'classical', initialMs: 1_800_000, incrementMs: 0 },
  { id: 'unlimited', label: 'No Clock', labelAr: 'بلا مؤقت', category: 'unlimited', initialMs: 0, incrementMs: 0 },
];

export const AI_PROFILES: AIProfile[] = [
  {
    id: 'ai-novice',
    name: 'Nadia (Novice)',
    nameAr: 'نادية (مبتدئ)',
    rating: 600,
    skillLevel: 1,
    depth: 2,
    moveTimeMs: 200,
    styleEn: 'Learning the basics and making natural developing moves.',
    styleAr: 'تتعلم الأساسيات وتلعب نقلات تطوير بسيطة.',
  },
  {
    id: 'ai-club',
    name: 'Tariq (Club)',
    nameAr: 'طارق (نادي)',
    rating: 1100,
    skillLevel: 5,
    depth: 5,
    moveTimeMs: 300,
    styleEn: 'Solid opening habits with occasional tactical oversights.',
    styleAr: 'أساسيات افتتاح متينة مع بعض الأخطاء التكتيكية.',
  },
  {
    id: 'ai-intermediate',
    name: 'Elena (Tactician)',
    nameAr: 'إيلينا (تكتيكية)',
    rating: 1500,
    skillLevel: 9,
    depth: 8,
    moveTimeMs: 420,
    styleEn: 'Sharp combinational play that punishes hanging pieces.',
    styleAr: 'لعب تكتيكي حاد يعاقب القطع غير المحمية.',
  },
  {
    id: 'ai-advanced',
    name: 'Karim (Master)',
    nameAr: 'كريم (أستاذ)',
    rating: 1950,
    skillLevel: 14,
    depth: 10,
    moveTimeMs: 600,
    styleEn: 'Deep positional understanding and accurate endgames.',
    styleAr: 'فهم موضعي عميق ونهايات دقيقة للغاية.',
  },
  {
    id: 'ai-gm',
    name: 'Stockfish GM',
    nameAr: 'ستوكفيش جراندماستر',
    rating: 2600,
    skillLevel: 20,
    depth: 12,
    moveTimeMs: 900,
    styleEn: 'Near-full Stockfish 19 tactical and strategic calculation.',
    styleAr: 'حسابات تكتيكية واستراتيجية قريبة من أقصى قوة لمحرك ستوكفيش 19.',
  },
];
