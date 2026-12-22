import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Play, Search, Trash2 } from 'lucide-react';
import { OPENINGS_DB, searchOpenings } from '../../game/openings';
import { AppSettings, OpeningCategory, OpeningNode, PieceColor, RepertoireEntry } from '../../game/types';
import { ChessBoard } from '../ChessBoard';

interface OpeningLibraryTabProps {
  settings: AppSettings;
  repertoire: RepertoireEntry[];
  onSaveRepertoire: (entry: RepertoireEntry) => void;
  onRemoveRepertoire: (id: string) => void;
  onPracticeFen: (fen: string) => void;
}

const CATEGORIES: Array<{ id: OpeningCategory | 'all'; en: string; ar: string }> = [
  { id: 'all', en: 'All', ar: 'الكل' },
  { id: 'open', en: 'Open', ar: 'مفتوحة' },
  { id: 'semi-open', en: 'Semi-Open', ar: 'شبه مفتوحة' },
  { id: 'closed', en: 'Closed', ar: 'مغلقة' },
  { id: 'indian', en: 'Indian', ar: 'هندية' },
  { id: 'gambit', en: 'Gambits', ar: 'غامبيت' },
  { id: 'flank', en: 'Flank', ar: 'جناحية' },
];

export function OpeningLibraryTab({
  settings,
  repertoire,
  onSaveRepertoire,
  onRemoveRepertoire,
  onPracticeFen,
}: OpeningLibraryTabProps) {
  const isAr = settings.language === 'ar';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<OpeningCategory | 'all'>('all');
  const [selected, setSelected] = useState<OpeningNode>(OPENINGS_DB[0]);
  const [lineMode, setLineMode] = useState<'main' | 'trap' | 'famous'>('main');
  const [ply, setPly] = useState<number>(OPENINGS_DB[0].moves.length);
  const [repColor, setRepColor] = useState<PieceColor>('w');
  const [showRepertoire, setShowRepertoire] = useState(false);

  const filtered = useMemo(() => searchOpenings(query, category), [query, category]);

  const activeMoves = useMemo(() => {
    if (lineMode === 'trap' && selected.trap) return selected.trap.moves;
    if (lineMode === 'famous' && selected.famousGame) return selected.famousGame.moves;
    return selected.moves;
  }, [lineMode, selected]);

  const boardState = useMemo(() => {
    const c = new Chess();
    let lastMove: { from: string; to: string } | null = null;
    for (let i = 0; i < Math.min(ply, activeMoves.length); i++) {
      try {
        const mv = c.move(activeMoves[i]);
        if (mv) lastMove = { from: mv.from, to: mv.to };
      } catch {
        break;
      }
    }
    return { fen: c.fen(), lastMove };
  }, [activeMoves, ply]);

  const isSaved = repertoire.some((r) => r.eco === selected.eco && r.color === repColor);

  const pickOpening = (op: OpeningNode) => {
    setSelected(op);
    setLineMode('main');
    setPly(op.moves.length);
    setShowRepertoire(false);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Search + Category Filter Row */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className={`w-4 h-4 absolute top-3 ${isAr ? 'right-3' : 'left-3'} text-[var(--text-secondary)]`} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isAr ? 'ابحث بالاسم أو رمز ECO أو النقلة...' : 'Search by name, ECO (B90), or moves...'}
            className={`w-full h-10 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-xs sm:text-sm focus:outline-none focus:border-[var(--accent-emerald)] ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
          />
        </div>
        <button
          type="button"
          onClick={() => setShowRepertoire((v) => !v)}
          className={`h-10 px-3.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
            showRepertoire
              ? 'bg-[var(--accent-emerald)] text-white'
              : 'bg-[var(--surface-panel)] border border-[var(--border-subtle)]'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>{isAr ? `جعبتي (${repertoire.length})` : `My Repertoire (${repertoire.length})`}</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              category === c.id
                ? 'bg-[var(--accent-emerald)] text-white'
                : 'bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {isAr ? c.ar : c.en}
          </button>
        ))}
        <span className="text-xs text-[var(--text-secondary)] tabular-nums px-2 whitespace-nowrap shrink-0">
          {filtered.length} {isAr ? 'افتتاح' : 'lines'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-5 items-start">
        {/* Board + Move Controls */}
        <div className="flex flex-col gap-3 w-full max-w-[540px] mx-auto">
          <ChessBoard
            fen={boardState.fen}
            settings={settings}
            lastMove={boardState.lastMove}
            interactive={false}
            testId="opening-library-board"
          />
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1" dir="ltr">
              <button
                type="button"
                aria-label="Previous move"
                onClick={() => setPly((p) => Math.max(0, p - 1))}
                className="w-9 h-9 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono-num px-2 text-[var(--text-secondary)]">
                {ply} / {activeMoves.length}
              </span>
              <button
                type="button"
                aria-label="Next move"
                onClick={() => setPly((p) => Math.min(activeMoves.length, p + 1))}
                className="w-9 h-9 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => onPracticeFen(boardState.fen)}
              className="h-9 px-3 rounded-md bg-[var(--accent-emerald)] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {isAr ? 'تدرب من الوضعية' : 'Practice Position'}
            </button>
          </div>
        </div>

        {/* Right Panel: Details / Repertoire / Searchable List */}
        <aside className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 flex flex-col gap-3.5">
          {showRepertoire ? (
            <div className="flex flex-col gap-3">
              <h2 className="text-base font-bold">{isAr ? 'جعبة الافتتاحيات الشخصية' : 'Personal Repertoire'}</h2>
              {repertoire.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed py-6 text-center">
                  {isAr
                    ? 'لم تحفظ أي افتتاح بعد. اختر افتتاحاً واضغط "حفظ في جعبتي".'
                    : 'No saved lines yet. Select any opening and tap Save to Repertoire.'}
                </p>
              ) : (
                <div className="flex flex-col gap-2 max-h-96 overflow-y-auto">
                  {repertoire.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-2.5 rounded-lg bg-[var(--surface-elevated)] flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const found = OPENINGS_DB.find((o) => o.eco === entry.eco);
                          if (found) pickOpening(found);
                        }}
                        className="text-start flex-1 min-w-0 cursor-pointer"
                      >
                        <div className="font-semibold truncate">
                          {entry.eco} · {entry.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] font-mono-num truncate">
                          {entry.color === 'w' ? (isAr ? 'أبيض' : 'White') : isAr ? 'أسود' : 'Black'} · {entry.moves.slice(0, 6).join(' ')}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${entry.name}`}
                        onClick={() => onRemoveRepertoire(entry.id)}
                        className="p-1.5 rounded hover:bg-red-500/15 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span className="font-mono-num text-[var(--accent-emerald)] font-bold">{selected.eco}</span>
                  <span>{selected.level}</span>
                </div>
                <h2 className="text-lg font-bold mt-0.5">{isAr ? selected.nameAr : selected.name}</h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-1">
                  {isAr ? selected.descriptionAr : selected.descriptionEn}
                </p>
              </div>

              {/* Line mode tabs: Main / Trap / Famous Game */}
              {(selected.trap || selected.famousGame) && (
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-elevated)] text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setLineMode('main');
                      setPly(selected.moves.length);
                    }}
                    className={`flex-1 py-1.5 rounded font-semibold cursor-pointer ${
                      lineMode === 'main' ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {isAr ? 'الرئيسي' : 'Main Line'}
                  </button>
                  {selected.trap && (
                    <button
                      type="button"
                      onClick={() => {
                        setLineMode('trap');
                        setPly(selected.trap!.moves.length);
                      }}
                      className={`flex-1 py-1.5 rounded font-semibold cursor-pointer ${
                        lineMode === 'trap' ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {isAr ? 'فخ' : 'Trap'}
                    </button>
                  )}
                  {selected.famousGame && (
                    <button
                      type="button"
                      onClick={() => {
                        setLineMode('famous');
                        setPly(selected.famousGame!.moves.length);
                      }}
                      className={`flex-1 py-1.5 rounded font-semibold cursor-pointer ${
                        lineMode === 'famous' ? 'bg-[var(--surface-panel)] shadow-sm' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {isAr ? 'مباراة شهيرة' : 'Master Game'}
                    </button>
                  )}
                </div>
              )}

              {lineMode === 'trap' && selected.trap && (
                <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-500/30 text-xs">
                  <div className="font-bold text-amber-400">{isAr ? selected.trap.nameAr : selected.trap.nameEn}</div>
                  <p className="text-[var(--text-secondary)] mt-0.5">
                    {isAr ? selected.trap.explanationAr : selected.trap.explanationEn}
                  </p>
                </div>
              )}
              {lineMode === 'famous' && selected.famousGame && (
                <div className="p-2.5 rounded-lg bg-[var(--surface-elevated)] text-xs">
                  <div className="font-bold">{selected.famousGame.title} ({selected.famousGame.year})</div>
                  <div className="text-[var(--text-secondary)]">
                    {selected.famousGame.players} · {selected.famousGame.result}
                  </div>
                </div>
              )}

              {/* Clickable move list */}
              <div className="flex flex-wrap gap-1 font-mono-num text-xs max-h-24 overflow-y-auto" dir="ltr">
                {activeMoves.map((mv, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPly(i + 1)}
                    className={`px-1.5 py-0.5 rounded cursor-pointer ${
                      ply === i + 1
                        ? 'bg-[var(--accent-emerald)] text-white font-bold'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                    }`}
                  >
                    {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                    {mv}
                  </button>
                ))}
              </div>

              {/* Save to Repertoire */}
              <div className="flex items-center gap-2">
                <select
                  aria-label="Repertoire side"
                  value={repColor}
                  onChange={(e) => setRepColor(e.target.value as PieceColor)}
                  className="h-9 px-2 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs"
                >
                  <option value="w">{isAr ? 'للأبيض' : 'White'}</option>
                  <option value="b">{isAr ? 'للأسود' : 'Black'}</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (isSaved) return;
                    onSaveRepertoire({
                      id: `rep_${selected.eco}_${repColor}`,
                      eco: selected.eco,
                      name: isAr ? selected.nameAr : selected.name,
                      color: repColor,
                      moves: selected.moves,
                      notes: '',
                      createdAt: Date.now(),
                    });
                  }}
                  className={`flex-1 h-9 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    isSaved
                      ? 'bg-emerald-600/20 text-emerald-400'
                      : 'bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/50'
                  }`}
                >
                  {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                  <span>{isSaved ? (isAr ? 'محفوظ في جعبتك' : 'Saved') : isAr ? 'حفظ في جعبتي' : 'Save to Repertoire'}</span>
                </button>
              </div>

              {/* Reference W/D/B Tendency Bar */}
              <div className="flex flex-col gap-1">
                <div className="h-2.5 rounded overflow-hidden flex w-full">
                  <div className="bg-[#e8ece8]" style={{ width: `${selected.whiteWinPct}%` }} />
                  <div className="bg-[#7b8984]" style={{ width: `${selected.drawPct}%` }} />
                  <div className="bg-[#232c2f]" style={{ width: `${selected.blackWinPct}%` }} />
                </div>
                <div className="flex justify-between text-[10px] font-mono-num text-[var(--text-secondary)]">
                  <span>W {selected.whiteWinPct}%</span>
                  <span>D {selected.drawPct}%</span>
                  <span>B {selected.blackWinPct}%</span>
                </div>
              </div>

              {/* Strategic Plans */}
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                <div className="p-2 rounded-lg bg-[var(--surface-elevated)]">
                  <span className="font-semibold">{isAr ? 'خطة الأبيض: ' : 'White Plan: '}</span>
                  <span className="text-[var(--text-secondary)]">{isAr ? selected.planWhiteAr : selected.planWhiteEn}</span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--surface-elevated)]">
                  <span className="font-semibold">{isAr ? 'خطة الأسود: ' : 'Black Plan: '}</span>
                  <span className="text-[var(--text-secondary)]">{isAr ? selected.planBlackAr : selected.planBlackEn}</span>
                </div>
                {(selected.strengthsEn || selected.weaknessesEn) && (
                  <div className="p-2 rounded-lg bg-[var(--surface-elevated)]/60 text-[11px] text-[var(--text-secondary)]">
                    {selected.strengthsEn && (
                      <div><strong className="text-emerald-400">+</strong> {isAr ? selected.strengthsAr : selected.strengthsEn}</div>
                    )}
                    {selected.weaknessesEn && (
                      <div><strong className="text-amber-400">−</strong> {isAr ? selected.weaknessesAr : selected.weaknessesEn}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Opening List */}
              <div className="max-h-48 overflow-y-auto flex flex-col gap-1 pt-2 border-t border-[var(--border-subtle)]">
                {filtered.map((op) => (
                  <button
                    key={op.eco}
                    type="button"
                    onClick={() => pickOpening(op)}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-md text-xs cursor-pointer transition-colors ${
                      selected.eco === op.eco
                        ? 'bg-[var(--accent-emerald)]/15 font-bold text-[var(--text-primary)]'
                        : 'hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <span className="truncate">{isAr ? op.nameAr : op.name}</span>
                    <span className="font-mono-num shrink-0 ms-2">{op.eco}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
