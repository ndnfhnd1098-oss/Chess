import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { BookMarked, Cpu, Eye, EyeOff, Play, Search } from 'lucide-react';
import { formatEvalScore } from '../../game/analysis';
import { CHESS_DICTIONARY, ENDGAME_PRESETS, MASTER_GAMES } from '../../game/learningTools';
import { chessAudio } from '../../game/sound';
import { stockfishClient } from '../../game/stockfishClient';
import { AppSettings, BoardArrow, EngineLine, PieceType } from '../../game/types';
import { ChessBoard } from '../ChessBoard';

interface ExtraToolsTabProps {
  settings: AppSettings;
  initialTool?: 'guess' | 'blindfold' | 'tablebase' | 'dictionary';
  navTick?: number;
  onPracticeFen: (fen: string) => void;
  onMasterGuessResult: (correct: boolean) => void;
  onBlindfoldSolved: () => void;
}

type ToolMode = 'guess' | 'blindfold' | 'tablebase' | 'dictionary';

export function ExtraToolsTab({
  settings,
  initialTool,
  navTick,
  onPracticeFen,
  onMasterGuessResult,
  onBlindfoldSolved,
}: ExtraToolsTabProps) {
  const isAr = settings.language === 'ar';
  const [tool, setTool] = useState<ToolMode>(initialTool ?? 'guess');

  useEffect(() => {
    if (initialTool) setTool(initialTool);
  }, [initialTool, navTick]);

  // --- Guess the Move State ---
  const [mgIdx, setMgIdx] = useState(0);
  const [keyCursor, setKeyCursor] = useState(0);
  const [guessStatus, setGuessStatus] = useState<{ kind: 'idle' | 'ok' | 'err' | 'done'; text: string }>({
    kind: 'idle',
    text: '',
  });
  const activeMasterGame = MASTER_GAMES[mgIdx];
  const targetPly = activeMasterGame.keyPlies[keyCursor] ?? activeMasterGame.movesSan.length - 1;

  const guessBoard = useMemo(() => {
    const c = new Chess();
    let lastMove: { from: string; to: string } | null = null;
    for (let i = 0; i < targetPly; i++) {
      const mv = c.move(activeMasterGame.movesSan[i]);
      if (mv) lastMove = { from: mv.from, to: mv.to };
    }
    return { fen: c.fen(), lastMove };
  }, [activeMasterGame, targetPly]);

  const handleGuessMove = (move: { from: string; to: string; promotion?: PieceType }) => {
    if (guessStatus.kind === 'done') return false;
    const c = new Chess(guessBoard.fen);
    let mv;
    try {
      mv = c.move({ from: move.from, to: move.to, promotion: move.promotion });
    } catch {
      return false;
    }
    if (!mv) return false;
    const expectedSan = activeMasterGame.movesSan[targetPly];
    const clean = (s: string) => s.replace(/[+#!?]/g, '');
    if (clean(mv.san) === clean(expectedSan)) {
      chessAudio.playVictory();
      onMasterGuessResult(true);
      if (keyCursor + 1 >= activeMasterGame.keyPlies.length) {
        setGuessStatus({
          kind: 'done',
          text: isAr
            ? `رائع! أنهيت المباراة بنجاح. النقلة الخالدة كانت ${expectedSan}!`
            : `Brilliant! You completed the game. Final master move: ${expectedSan}.`,
        });
      } else {
        setGuessStatus({
          kind: 'ok',
          text: isAr ? `صحيح! لعب الأستاذ ${expectedSan}` : `Correct! The master played ${expectedSan}.`,
        });
      }
      return true;
    }
    chessAudio.playIllegal();
    onMasterGuessResult(false);
    setGuessStatus({
      kind: 'err',
      text: isAr ? `ليست نقلة الأستاذ. جرّب مجدداً!` : `Not the master's move — try again!`,
    });
    return false;
  };

  // --- Blindfold Trainer State ---
  const [bfHideBoard, setBfHideBoard] = useState(true);
  const [bfFeedback, setBfFeedback] = useState('');
  const [bfAnswer, setBfAnswer] = useState('');
  const bfPrompt = {
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    moves: '1. e4 e5  2. Nf3 Nc6',
    questionEn: 'Which Black piece is currently defending the pawn on e5?',
    questionAr: 'أي قطعة سوداء تحمي حالياً بيدق e5؟',
    options: [
      { id: 'n', en: 'Knight on c6', ar: 'الحصان على c6', correct: true },
      { id: 'b', en: 'Bishop on f8', ar: 'الفيل على f8', correct: false },
      { id: 'q', en: 'Queen on d8', ar: 'الوزير على d8', correct: false },
      { id: 'p', en: 'Pawn on d7', ar: 'البيدق على d7', correct: false },
    ],
  };

  // --- Live Endgame Tablebase (Stockfish 19) ---
  const [egIdx, setEgIdx] = useState(0);
  const [customFen, setCustomFen] = useState(ENDGAME_PRESETS[0].fen);
  const [tbLoading, setTbLoading] = useState(false);
  const [tbLines, setTbLines] = useState<EngineLine[]>([]);
  const [tbError, setTbError] = useState('');

  const probeTablebase = async (fenToProbe: string) => {
    setTbError('');
    setTbLoading(true);
    try {
      new Chess(fenToProbe); // validate FEN
      const res = await stockfishClient.evaluatePosition(fenToProbe, 11, 2);
      setTbLines(res.lines);
    } catch {
      setTbError(isAr ? 'صيغة FEN غير صالحة.' : 'Invalid FEN position.');
    } finally {
      setTbLoading(false);
    }
  };

  const tbArrows: BoardArrow[] = useMemo(() => {
    const first = tbLines[0];
    if (!first || first.uciMove.length < 4) return [];
    return [{ from: first.uciMove.slice(0, 2), to: first.uciMove.slice(2, 4), color: '#2ea577' }];
  }, [tbLines]);

  // --- Dictionary State ---
  const [dictQuery, setDictQuery] = useState('');
  const dictFiltered = useMemo(() => {
    const q = dictQuery.trim().toLowerCase();
    return CHESS_DICTIONARY.filter(
      (d) =>
        !q ||
        d.termEn.toLowerCase().includes(q) ||
        d.termAr.includes(q) ||
        d.defEn.toLowerCase().includes(q) ||
        d.defAr.includes(q)
    );
  }, [dictQuery]);

  return (
    <div className="flex flex-col gap-4 animate-view-enter">
      {/* Sub-mode switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['guess', isAr ? 'خمّن النقلة' : 'Guess the Move'],
            ['blindfold', isAr ? 'التدريب الأعمى' : 'Blindfold'],
            ['tablebase', isAr ? 'قاعدة النهايات' : 'Endgame Tablebase'],
            ['dictionary', isAr ? 'قاموس الشطرنج' : 'Dictionary'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTool(id)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              tool === id
                ? 'bg-[var(--accent-emerald)] text-white'
                : 'bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* GUESS THE MOVE */}
      {tool === 'guess' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-5 items-start">
          <div className="w-full max-w-[540px] mx-auto">
            <ChessBoard
              fen={guessBoard.fen}
              settings={settings}
              lastMove={guessBoard.lastMove}
              interactive={guessStatus.kind !== 'done'}
              onMove={handleGuessMove}
              testId="guess-move-board"
            />
          </div>
          <aside className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 flex flex-col gap-3.5">
            <div>
              <div className="text-xs text-[var(--accent-emerald)] font-semibold">
                {activeMasterGame.event} · {activeMasterGame.year}
              </div>
              <h2 className="text-lg font-bold mt-0.5">{isAr ? activeMasterGame.titleAr : activeMasterGame.titleEn}</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {isAr ? activeMasterGame.notesAr : activeMasterGame.notesEn}
              </p>
            </div>
            <div className="text-xs text-[var(--text-secondary)] font-mono-num">
              {isAr ? 'موقف' : 'Key Move'} {keyCursor + 1} / {activeMasterGame.keyPlies.length}
            </div>
            {guessStatus.text && (
              <div
                className={`p-3 rounded-lg text-xs font-medium ${
                  guessStatus.kind === 'err' ? 'bg-red-500/15 text-red-400' : 'bg-emerald-600/15 text-emerald-400'
                }`}
              >
                {guessStatus.text}
              </div>
            )}
            <div className="flex gap-2">
              {guessStatus.kind === 'ok' && (
                <button
                  type="button"
                  onClick={() => {
                    setKeyCursor((c) => c + 1);
                    setGuessStatus({ kind: 'idle', text: '' });
                  }}
                  className="flex-1 h-10 rounded-md bg-[var(--accent-emerald)] text-white text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'النقلة التالية' : 'Next Key Move'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const ans = activeMasterGame.movesSan[targetPly];
                  setGuessStatus({
                    kind: 'ok',
                    text: isAr ? `نقلة الأستاذ: ${ans}` : `Master move: ${ans}`,
                  });
                }}
                className="flex-1 h-10 rounded-md bg-[var(--surface-elevated)] text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إظهار الحل' : 'Reveal'}
              </button>
            </div>
            <div className="flex flex-col gap-1 pt-2 border-t border-[var(--border-subtle)]">
              {MASTER_GAMES.map((g, i) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setMgIdx(i);
                    setKeyCursor(0);
                    setGuessStatus({ kind: 'idle', text: '' });
                  }}
                  className={`px-3 py-2 rounded-md text-xs text-start cursor-pointer ${
                    i === mgIdx ? 'bg-[var(--accent-emerald)]/15 font-bold' : 'hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isAr ? g.titleAr : g.titleEn}
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* BLINDFOLD TRAINER */}
      {tool === 'blindfold' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-5 items-start">
          <div className="w-full max-w-[460px] mx-auto">
            {bfHideBoard ? (
              <div className="aspect-square rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col items-center justify-center gap-3 p-6 text-center">
                <EyeOff className="w-10 h-10 text-[var(--text-secondary)]" />
                <div className="font-mono-num text-lg font-bold">{bfPrompt.moves}</div>
                <p className="text-xs text-[var(--text-secondary)] max-w-xs">
                  {isAr
                    ? 'تخيّل الرقعة في ذهنك ثم أجب عن السؤال، أو أظهر الرقعة للتحقق.'
                    : 'Visualize the position in your head, answer the question, or reveal the board to check.'}
                </p>
              </div>
            ) : (
              <ChessBoard fen={bfPrompt.fen} settings={settings} interactive={false} />
            )}
          </div>
          <aside className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 flex flex-col gap-3.5">
            <h2 className="text-lg font-bold">{isAr ? 'تدريب الشطرنج الأعمى والتخيل' : 'Blindfold Visualization'}</h2>
            <p className="text-sm">{isAr ? bfPrompt.questionAr : bfPrompt.questionEn}</p>
            <div className="flex flex-col gap-2">
              {bfPrompt.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setBfAnswer(opt.id);
                    if (opt.correct) {
                      chessAudio.playVictory();
                      setBfFeedback(isAr ? 'إجابة صحيحة! تخيّل ممتاز.' : 'Correct! Sharp visualization.');
                      onBlindfoldSolved();
                    } else {
                      chessAudio.playIllegal();
                      setBfFeedback(isAr ? 'حاول مجدداً — راجع النقلة 2...Nc6.' : 'Not quite — check move 2...Nc6.');
                    }
                  }}
                  className={`h-10 px-3 rounded-lg border text-xs font-semibold text-start cursor-pointer ${
                    bfAnswer === opt.id
                      ? opt.correct
                        ? 'border-emerald-500 bg-emerald-500/15'
                        : 'border-red-500 bg-red-500/15'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                  }`}
                >
                  {isAr ? opt.ar : opt.en}
                </button>
              ))}
            </div>
            {bfFeedback && <p className="text-xs font-medium text-[var(--accent-emerald)]">{bfFeedback}</p>}
            <button
              type="button"
              onClick={() => setBfHideBoard((v) => !v)}
              className="h-10 rounded-md bg-[var(--surface-elevated)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {bfHideBoard ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {bfHideBoard ? (isAr ? 'إظهار الرقعة' : 'Reveal Board') : isAr ? 'إخفاء الرقعة' : 'Hide Board'}
            </button>
          </aside>
        </div>
      )}

      {/* LIVE ENDGAME TABLEBASE (STOCKFISH 19) */}
      {tool === 'tablebase' && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-5 items-start">
          <div className="w-full max-w-[520px] mx-auto">
            <ChessBoard
              fen={customFen}
              settings={settings}
              arrows={tbArrows}
              interactive={false}
              testId="tablebase-board"
            />
          </div>
          <aside className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 flex flex-col gap-3.5">
            <h2 className="text-lg font-bold">{isAr ? 'قاعدة بيانات النهايات (ستوكفيش 19)' : 'Live Endgame Tablebase'}</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {isAr
                ? 'تحليل حقيقي ومباشر لأي وضعية نهايات باستخدام محرك ستوكفيش 19.'
                : 'Real live Stockfish 19 probing on classic endgames or any custom FEN.'}
            </p>
            <div className="flex flex-col gap-1">
              {ENDGAME_PRESETS.map((eg, i) => (
                <button
                  key={eg.id}
                  type="button"
                  onClick={() => {
                    setEgIdx(i);
                    setCustomFen(eg.fen);
                    setTbLines([]);
                  }}
                  className={`px-3 py-2 rounded-md text-xs text-start cursor-pointer ${
                    i === egIdx ? 'bg-[var(--accent-emerald)]/15 font-bold' : 'hover:bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isAr ? eg.titleAr : eg.titleEn}
                </button>
              ))}
            </div>
            <input
              type="text"
              aria-label="Custom FEN"
              value={customFen}
              onChange={(e) => setCustomFen(e.target.value)}
              className="h-9 px-2.5 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[11px] font-mono-num"
            />
            {tbError && <p className="text-xs text-red-400">{tbError}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={tbLoading}
                onClick={() => probeTablebase(customFen)}
                className="flex-1 h-10 rounded-md bg-[var(--accent-emerald)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5" />
                {tbLoading ? (isAr ? 'جارٍ الحساب...' : 'Probing...') : isAr ? 'احسب أفضل نقلة' : 'Probe Stockfish'}
              </button>
              <button
                type="button"
                onClick={() => onPracticeFen(customFen)}
                className="h-10 px-3 rounded-md bg-[var(--surface-elevated)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {isAr ? 'العبها' : 'Play'}
              </button>
            </div>
            {tbLines.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--border-subtle)] text-xs font-mono-num">
                {tbLines.map((ln, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 rounded bg-[var(--surface-elevated)]">
                    <span>#{idx + 1} · {ln.uciMove}</span>
                    <span className="text-[var(--accent-emerald)] font-bold">{formatEvalScore(ln.score)}</span>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* BILINGUAL CHESS DICTIONARY */}
      {tool === 'dictionary' && (
        <div className="flex flex-col gap-4">
          <div className="relative max-w-md">
            <Search className={`w-4 h-4 absolute top-3 ${isAr ? 'right-3' : 'left-3'} text-[var(--text-secondary)]`} />
            <input
              type="text"
              value={dictQuery}
              onChange={(e) => setDictQuery(e.target.value)}
              placeholder={isAr ? 'ابحث في قاموس الشطرنج...' : 'Search chess terms...'}
              className={`w-full h-10 rounded-lg bg-[var(--surface-panel)] border border-[var(--border-subtle)] text-sm ${isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {dictFiltered.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <BookMarked className="w-3.5 h-3.5 text-[var(--accent-emerald)]" />
                  <span>{item.category}</span>
                </div>
                <h3 className="text-sm font-bold">{isAr ? item.termAr : item.termEn}</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {isAr ? item.defAr : item.defEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
