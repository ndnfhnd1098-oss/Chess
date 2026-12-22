import { useState } from 'react';
import { RotateCcw, Volume2, X } from 'lucide-react';
import { PIECE_THEMES, resolvePieceSet } from '../game/pieceThemes';
import { chessAudio } from '../game/sound';
import {
  BACKGROUND_THEMES,
  BOARD_THEMES,
  HIGHLIGHT_PRESETS,
  resolveBoardColors,
} from '../game/themes';
import { getCopy } from '../i18n/translations';
import {
  AppSettings,
  BackgroundThemeId,
  HighlightStyle,
  LegalMoveStyle,
  PieceColor,
  PieceSetId,
  PieceType,
  SoundPackId,
} from '../game/types';
import { ChessPiece } from './ChessPieces';

interface SettingsModalProps {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  onResetData: () => void;
  onClose: () => void;
}

const SOUND_PACKS: Array<{ id: SoundPackId; key: 'soundWood' | 'soundCrisp' | 'soundSoft' }> = [
  { id: 'wood', key: 'soundWood' },
  { id: 'crisp', key: 'soundCrisp' },
  { id: 'soft', key: 'soundSoft' },
];

const ALL_SIX: PieceType[] = ['k', 'q', 'r', 'b', 'n', 'p'];

function MiniPreviewBoard({ draft }: { draft: AppSettings }) {
  const theme = resolveBoardColors(
    draft.boardTheme,
    draft.customLightSquare,
    draft.customDarkSquare,
    draft.highlightStyle || 'classic'
  );
  const legalStyle = draft.legalMoveStyle || 'dots';

  const cells: Array<{
    r: number;
    c: number;
    piece?: { type: PieceType; color: 'w' | 'b' };
    lastMove?: boolean;
    selected?: boolean;
    legal?: boolean;
    coordR?: string;
    coordF?: string;
  }> = [
    { r: 0, c: 0, piece: { type: 'r', color: 'b' }, coordR: '4' },
    { r: 0, c: 1, piece: { type: 'n', color: 'b' } },
    { r: 0, c: 2, legal: true },
    { r: 0, c: 3, piece: { type: 'k', color: 'b' } },
    { r: 1, c: 0, coordR: '3' },
    { r: 1, c: 1, lastMove: true, piece: { type: 'n', color: 'w' } },
    { r: 1, c: 2, legal: true },
    { r: 1, c: 3, piece: { type: 'q', color: 'b' } },
    { r: 2, c: 0, coordR: '2', piece: { type: 'p', color: 'w' } },
    { r: 2, c: 1, selected: true, piece: { type: 'b', color: 'w' } },
    { r: 2, c: 2 },
    { r: 2, c: 3, legal: true },
    { r: 3, c: 0, coordR: '1', coordF: 'a', piece: { type: 'k', color: 'w' } },
    { r: 3, c: 1, coordF: 'b' },
    { r: 3, c: 2, coordF: 'c', lastMove: true, piece: { type: 'q', color: 'w' } },
    { r: 3, c: 3, coordF: 'd', piece: { type: 'r', color: 'w' } },
  ];

  return (
    <div
      className="grid grid-cols-4 grid-rows-4 w-full max-w-[208px] aspect-square rounded-lg overflow-hidden shadow-md mx-auto shrink-0"
      style={{ border: `3px solid ${theme.frameBorder}` }}
      dir="ltr"
    >
      {cells.map((cell) => {
        const isLight = (cell.r + cell.c) % 2 === 0;
        let bg = isLight ? theme.light : theme.dark;
        if (cell.lastMove) bg = isLight ? theme.lastMoveLight : theme.lastMoveDark;
        if (cell.selected) bg = isLight ? theme.selectedLight : theme.selectedDark;
        return (
          <div
            key={`${cell.r}-${cell.c}`}
            className="relative flex items-center justify-center"
            style={{ backgroundColor: bg }}
          >
            {draft.showCoordinates && cell.coordR && (
              <span
                className="absolute top-0.5 left-1 text-[9px] font-bold leading-none opacity-85"
                style={{ color: isLight ? theme.coordLight : theme.coordDark }}
              >
                {cell.coordR}
              </span>
            )}
            {draft.showCoordinates && cell.coordF && (
              <span
                className="absolute bottom-0.5 right-1 text-[9px] font-bold leading-none opacity-85"
                style={{ color: isLight ? theme.coordLight : theme.coordDark }}
              >
                {cell.coordF}
              </span>
            )}
            {draft.showLegalMoves && cell.legal && legalStyle === 'dots' && (
              <span
                className="w-[28%] h-[28%] rounded-full"
                style={{ backgroundColor: 'rgba(18, 28, 24, 0.3)' }}
              />
            )}
            {draft.showLegalMoves && cell.legal && legalStyle === 'rings' && (
              <span
                className="w-[46%] h-[46%] rounded-full"
                style={{ border: '3px solid rgba(18, 28, 24, 0.36)' }}
              />
            )}
            {cell.piece && (
              <ChessPiece
                type={cell.piece.type}
                color={cell.piece.color}
                pieceSet={resolvePieceSet(cell.piece.color, draft)}
                className="w-[86%] h-[86%]"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function SettingsModal({ settings, onChange, onResetData, onClose }: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>(() => ({
    ...settings,
    whitePieceSet: settings.whitePieceSet || settings.pieceSet || 'staunton',
    blackPieceSet: settings.blackPieceSet || settings.pieceSet || 'staunton',
    syncPieceSets: settings.syncPieceSets ?? true,
  }));
  const [editSide, setEditSide] = useState<'both' | PieceColor>('both');
  const [confirmReset, setConfirmReset] = useState(false);

  const t = getCopy(draft.language);
  const isAr = draft.language === 'ar';

  const patch = (partial: Partial<AppSettings>) => {
    setDraft((prev) => {
      const next = { ...prev, ...partial };
      if (
        partial.language !== undefined ||
        partial.colorMode !== undefined ||
        partial.backgroundTheme !== undefined
      ) {
        onChange(next);
      }
      return next;
    });
  };

  const selectPieceSet = (id: PieceSetId) => {
    if (editSide === 'both') {
      patch({ pieceSet: id, whitePieceSet: id, blackPieceSet: id, syncPieceSets: true });
    } else if (editSide === 'w') {
      patch({ whitePieceSet: id, syncPieceSets: id === draft.blackPieceSet });
    } else {
      patch({ blackPieceSet: id, syncPieceSets: id === draft.whitePieceSet });
    }
  };

  const activeSetId: PieceSetId =
    editSide === 'b'
      ? draft.blackPieceSet || draft.pieceSet
      : draft.whitePieceSet || draft.pieceSet;

  const whitePreviewSet = resolvePieceSet('w', draft);
  const blackPreviewSet = resolvePieceSet('b', draft);

  const handleResetToClassic = () => {
    patch({
      boardTheme: 'emerald',
      pieceSet: 'staunton',
      whitePieceSet: 'staunton',
      blackPieceSet: 'staunton',
      syncPieceSets: true,
      highlightStyle: 'classic',
      legalMoveStyle: 'dots',
    });
  };

  const handleApply = () => {
    chessAudio.pack = draft.soundPack;
    chessAudio.enabled = draft.soundEnabled;
    onChange(draft);
    onClose();
  };

  const handleTestSound = (pack: SoundPackId) => {
    const prevPack = chessAudio.pack;
    const prevEnabled = chessAudio.enabled;
    chessAudio.enabled = true;
    chessAudio.pack = pack;
    chessAudio.playCapture();
    chessAudio.pack = prevPack;
    chessAudio.enabled = prevEnabled;
  };

  const previewTheme = resolveBoardColors(
    draft.boardTheme,
    draft.customLightSquare,
    draft.customDarkSquare,
    draft.highlightStyle || 'classic'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-5 sm:p-6 shadow-2xl animate-modal-rise flex flex-col gap-5 max-h-[92dvh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="font-display text-xl font-bold">{t.settingsTitle}</h2>
            <p className="text-xs text-[var(--accent-emerald)] font-medium mt-0.5">{t.allFreeNote}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetToClassic}
              className="h-8 px-2.5 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/50 text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'كلاسيكي' : 'Classic Reset'}</span>
            </button>
            <button
              type="button"
              aria-label={t.close}
              onClick={onClose}
              className="w-9 h-9 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Preview Board + Full 6-Piece White/Black Lineup */}
        <div className="grid grid-cols-1 sm:grid-cols-[216px_1fr] gap-5 items-center pb-4 border-b border-[var(--border-subtle)]">
          <div className="flex flex-col items-center gap-2">
            <MiniPreviewBoard draft={draft} />
            <span className="text-[11px] text-[var(--text-secondary)] font-medium">{t.preview}</span>
          </div>

          <div className="flex flex-col gap-3">
            {/* Full 6-piece White & Black Strip */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span>{isAr ? 'الأبيض' : 'White'}: {PIECE_THEMES.find((p) => p.id === whitePreviewSet)?.[isAr ? 'nameAr' : 'nameEn']}</span>
                <span>{isAr ? 'الأسود' : 'Black'}: {PIECE_THEMES.find((p) => p.id === blackPreviewSet)?.[isAr ? 'nameAr' : 'nameEn']}</span>
              </div>
              <div
                className="grid grid-cols-6 gap-1 p-1.5 rounded-lg"
                style={{ backgroundColor: previewTheme.dark }}
              >
                {ALL_SIX.map((pt) => (
                  <div key={`w-${pt}`} className="aspect-square flex items-center justify-center">
                    <ChessPiece type={pt} color="w" pieceSet={whitePreviewSet} className="w-9 h-9" />
                  </div>
                ))}
              </div>
              <div
                className="grid grid-cols-6 gap-1 p-1.5 rounded-lg"
                style={{ backgroundColor: previewTheme.light }}
              >
                {ALL_SIX.map((pt) => (
                  <div key={`b-${pt}`} className="aspect-square flex items-center justify-center">
                    <ChessPiece type={pt} color="b" pieceSet={blackPreviewSet} className="w-9 h-9" />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-[var(--text-secondary)]">{t.language}</span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--surface-elevated)]">
                  <button
                    type="button"
                    onClick={() => patch({ language: 'en' })}
                    className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                      draft.language === 'en' ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ language: 'ar' })}
                    className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                      draft.language === 'ar' ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    العربية
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-[var(--text-secondary)]">{t.appearance}</span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--surface-elevated)]">
                  <button
                    type="button"
                    onClick={() => patch({ colorMode: 'dark' })}
                    className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                      draft.colorMode === 'dark' ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {t.darkMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ colorMode: 'light' })}
                    className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                      draft.colorMode === 'light' ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {t.lightMode}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Independent Piece Skins Section (7 Artistic + 4 Classic — All Free!) */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold">{isAr ? 'مجموعات القطع الفنية (11 مجموعة مجانية)' : 'Artistic Piece Skins (11 Free Collections)'}</span>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-elevated)] text-[11px]">
              {(
                [
                  ['both', isAr ? 'الجانبان' : 'Both Sides'],
                  ['w', isAr ? 'الأبيض فقط' : 'White Only'],
                  ['b', isAr ? 'الأسود فقط' : 'Black Only'],
                ] as const
              ).map(([side, label]) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setEditSide(side)}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer whitespace-nowrap ${
                    editSide === side ? 'bg-[var(--surface-panel)] shadow-sm text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PIECE_THEMES.map((ps) => {
              const active = activeSetId === ps.id;
              return (
                <button
                  key={ps.id}
                  type="button"
                  onClick={() => selectPieceSet(ps.id)}
                  className={`flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/12'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]/55 hover:border-[var(--text-secondary)]/50'
                  }`}
                >
                  <div
                    className={`flex items-center justify-center gap-0.5 px-2 py-1 rounded-lg ${
                      editSide === 'b'
                        ? 'bg-[#e9efe8]/92'
                        : editSide === 'w'
                        ? 'bg-[#1f302a]/85'
                        : 'bg-[#5a8467]/65'
                    }`}
                    dir="ltr"
                  >
                    <ChessPiece type="k" color={editSide === 'b' ? 'b' : 'w'} pieceSet={ps.id} className="w-8 h-8" />
                    <ChessPiece type="n" color={editSide === 'w' ? 'w' : 'b'} pieceSet={ps.id} className="w-8 h-8" />
                    <ChessPiece type="q" color={editSide === 'b' ? 'b' : 'w'} pieceSet={ps.id} className="w-8 h-8" />
                  </div>
                  <span className="text-xs font-bold leading-tight">{isAr ? ps.nameAr : ps.nameEn}</span>
                  <span className="text-[10px] text-[var(--text-secondary)] leading-tight line-clamp-1">
                    {isAr ? ps.descAr : ps.descEn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Background Surface Presets */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">{t.backgroundTheme}</span>
          <div className="grid grid-cols-4 gap-1.5">
            {BACKGROUND_THEMES.map((bg) => {
              const active = (draft.backgroundTheme || 'forest') === bg.id;
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => patch({ backgroundTheme: bg.id as BackgroundThemeId })}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/12 text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 text-[var(--text-secondary)]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                    style={{ backgroundColor: draft.colorMode === 'dark' ? bg.swatchDark : bg.swatchLight }}
                  />
                  <span className="truncate">{isAr ? bg.labelAr : bg.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 8 Free Board Skins + Custom Colors */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">{t.boardTheme}</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {BOARD_THEMES.map((th) => {
              const active = draft.boardTheme === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => patch({ boardTheme: th.id })}
                  className={`flex items-center gap-2 p-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/12'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]/50 hover:border-[var(--text-secondary)]/50'
                  }`}
                >
                  <div className="grid grid-cols-2 w-6 h-6 rounded overflow-hidden shrink-0">
                    <span style={{ backgroundColor: th.light }} />
                    <span style={{ backgroundColor: th.dark }} />
                    <span style={{ backgroundColor: th.dark }} />
                    <span style={{ backgroundColor: th.light }} />
                  </div>
                  <span className="truncate">{isAr ? th.nameAr : th.name.split(' ')[1] || th.name}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="color"
                value={draft.customLightSquare}
                onChange={(e) => patch({ boardTheme: 'custom', customLightSquare: e.target.value })}
                className="w-7 h-7 rounded border border-[var(--border-subtle)] cursor-pointer"
              />
              {t.lightSquare}
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="color"
                value={draft.customDarkSquare}
                onChange={(e) => patch({ boardTheme: 'custom', customDarkSquare: e.target.value })}
                className="w-7 h-7 rounded border border-[var(--border-subtle)] cursor-pointer"
              />
              {t.darkSquare}
            </label>
          </div>
        </div>

        {/* Highlights, Legal Indicators & Animation Speed */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">{t.highlightStyle}</span>
            <div className="grid grid-cols-4 gap-1">
              {HIGHLIGHT_PRESETS.map((hl) => {
                const active = (draft.highlightStyle || 'classic') === hl.id;
                return (
                  <button
                    key={hl.id}
                    type="button"
                    title={isAr ? hl.labelAr : hl.labelEn}
                    aria-label={isAr ? hl.labelAr : hl.labelEn}
                    onClick={() => patch({ highlightStyle: hl.id as HighlightStyle })}
                    className={`h-9 rounded-md border flex items-center justify-center cursor-pointer ${
                      active ? 'border-[var(--accent-emerald)] ring-1 ring-[var(--accent-emerald)]' : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-sm" style={{ backgroundColor: hl.dark }} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">{t.legalStyle}</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--surface-elevated)]">
              {(
                [
                  ['dots', t.styleDots],
                  ['rings', t.styleRings],
                  ['off', t.styleOff],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => patch({ legalMoveStyle: id as LegalMoveStyle, showLegalMoves: id !== 'off' })}
                  className={`py-1.5 text-[11px] font-semibold rounded cursor-pointer ${
                    (draft.legalMoveStyle || 'dots') === id
                      ? 'bg-[var(--surface-panel)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">{t.animSpeed}</span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--surface-elevated)]">
              {(
                [
                  ['fast', t.animFast],
                  ['normal', t.animNormal],
                  ['off', t.animOff],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => patch({ animationSpeed: id })}
                  className={`py-1.5 text-[11px] font-semibold rounded cursor-pointer ${
                    draft.animationSpeed === id ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sound Style with Live Test */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">{t.soundPack}</span>
          <div className="grid grid-cols-3 gap-2">
            {SOUND_PACKS.map((sp) => {
              const active = (draft.soundPack || 'wood') === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    patch({ soundPack: sp.id });
                    handleTestSound(sp.id);
                  }}
                  className={`h-10 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/12 text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]/50 text-[var(--text-secondary)]'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{t[sp.key]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Gameplay Toggles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {(
            [
              ['soundEnabled', t.soundFx],
              ['showCoordinates', t.showCoords],
              ['showEvalBar', t.showEval],
              ['autoQueen', t.autoQueen],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[var(--surface-elevated)] cursor-pointer font-medium"
            >
              <span className="truncate">{label}</span>
              <input
                type="checkbox"
                checked={draft[key]}
                onChange={(e) => patch({ [key]: e.target.checked })}
                className="w-4 h-4 accent-[#2ea577] shrink-0"
              />
            </label>
          ))}
        </div>

        {/* Footer Actions with Confirmation */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
          {confirmReset ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-400 font-medium">{t.confirmResetData}</span>
              <button
                type="button"
                onClick={onResetData}
                className="px-3 py-1.5 rounded bg-red-600 text-white font-semibold cursor-pointer"
              >
                {t.confirm}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded bg-[var(--surface-elevated)] cursor-pointer"
              >
                {t.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs text-red-400 hover:text-red-300 font-medium cursor-pointer"
            >
              {t.resetData}
            </button>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-[var(--surface-elevated)] text-sm font-medium cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2 rounded-md bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-white text-sm font-semibold cursor-pointer"
            >
              {t.applyChanges}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
