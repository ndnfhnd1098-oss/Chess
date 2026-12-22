import { PieceSetId } from './types';

export interface PieceThemeMeta {
  id: PieceSetId;
  nameEn: string;
  nameAr: string;
  descEn: string;
  descAr: string;
  group: 'artistic' | 'classic';
}

export const PIECE_THEMES: PieceThemeMeta[] = [
  {
    id: 'staunton',
    nameEn: 'Classic',
    nameAr: 'كلاسيكي',
    descEn: 'Timeless tournament Staunton silhouette',
    descAr: 'تصميم ستاونتون الكلاسيكي للبطولات',
    group: 'classic',
  },
  {
    id: 'dragon',
    nameEn: 'Fantasy Dragon',
    nameAr: 'تنانين خيالية',
    descEn: 'Horned dragons, wyvern queen & spire towers',
    descAr: 'تنانين مجنحة وملكة ويفرن وأبراج أسطورية',
    group: 'artistic',
  },
  {
    id: 'medieval',
    nameEn: 'Medieval',
    nameAr: 'عصور وسطى',
    descEn: 'Armored knights, monarchs, keeps & warriors',
    descAr: 'فرسان مدرعون وملوك وقلاع ومحاربون',
    group: 'artistic',
  },
  {
    id: 'royal',
    nameEn: 'Royal Imperial',
    nameAr: 'ملكي فاخر',
    descEn: 'Gilded crowns, imperial crest & jewel trim',
    descAr: 'تيجان مذهبة وزخارف ملكية فاخرة',
    group: 'artistic',
  },
  {
    id: 'egyptian',
    nameEn: 'Ancient Egyptian',
    nameAr: 'مصري قديم',
    descEn: 'Pharaohs, Anubis, obelisks, ankh & pyramids',
    descAr: 'فراعنة وأنوبيس ومسلات ومفتاح الحياة وأهرامات',
    group: 'artistic',
  },
  {
    id: 'darkfantasy',
    nameEn: 'Dark Fantasy',
    nameAr: 'فانتازيا مظلمة',
    descEn: 'Lich crown, raven sorceress & gothic citadel',
    descAr: 'ملك مظلم وساحرة الغراب وقلعة قوطية',
    group: 'artistic',
  },
  {
    id: 'futuristic',
    nameEn: 'Futuristic',
    nameAr: 'مستقبلي',
    descEn: 'Robotic cores, mecha knights & plasma units',
    descAr: 'روبوتات وفرسان ميكا ووحدات بلازما',
    group: 'artistic',
  },
  {
    id: 'cartoon',
    nameEn: 'Cartoon',
    nameAr: 'كرتوني',
    descEn: 'Playful smiling characters & chunky silhouettes',
    descAr: 'شخصيات مرحة وملونة برسومات لطيفة',
    group: 'artistic',
  },
  {
    id: 'neo',
    nameEn: 'Neo',
    nameAr: 'نيو',
    descEn: 'Crisp modern lines with emerald accents',
    descAr: 'خطوط عصرية حادة بلمسة زمردية',
    group: 'classic',
  },
  {
    id: 'wood',
    nameEn: 'Carved Wood',
    nameAr: 'خشب منحوت',
    descEn: 'Warm hand-turned walnut & boxwood tones',
    descAr: 'ألوان خشب الجوز والبقس الدافئة',
    group: 'classic',
  },
  {
    id: 'minimal',
    nameEn: 'Minimal',
    nameAr: 'بسيط',
    descEn: 'Ultra-clean high-contrast geometry',
    descAr: 'أشكال هندسية فائقة البساطة والوضوح',
    group: 'classic',
  },
];

export function resolvePieceSet(
  color: 'w' | 'b',
  settings: { pieceSet: PieceSetId; whitePieceSet?: PieceSetId; blackPieceSet?: PieceSetId }
): PieceSetId {
  if (color === 'w') return settings.whitePieceSet || settings.pieceSet || 'staunton';
  return settings.blackPieceSet || settings.pieceSet || 'staunton';
}
