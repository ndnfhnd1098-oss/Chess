import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Flag,
  Handshake,
  Home,
  Menu,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { computeEloDelta } from '../game/analysis';
import { onlineClient, OnlineRoomSnapshot } from '../game/onlineClient';
import { chessAudio } from '../game/sound';
import { stockfishClient } from '../game/stockfishClient';
import { AI_PROFILES, TIME_CONTROLS } from '../game/themes';
import { getCopy } from '../i18n/translations';
import {
  AppSettings,
  EngineScore,
  GameMode,
  PieceColor,
  PieceType,
  PlayerProfile,
  SavedGame,
} from '../game/types';
import { ChessBoard } from './ChessBoard';

interface PlayViewProps {
  settings: AppSettings;
  profile: PlayerProfile;
  mode: GameMode;
  timeControlId: string;
  aiId: string;
  playerSidePreference: PieceColor | 'random';
  initialFen?: string;
  onlineRoom: OnlineRoomSnapshot | null;
  onlineColor: PieceColor;
  onChangeMode: (m: GameMode) => void;
  onChangeTimeControl: (id: string) => void;
  onChangeAi: (id: string) => void;
  onChangeSide: (side: PieceColor | 'random') => void;
  onToggleSound: () => void;
  onGameFinished: (game: SavedGame, eloDelta: number) => void;
  onAnalyzeGame: (game: SavedGame) => void;
  onOpenOnline: () => void;
  onBackToTitle: () => void;
  onOnlineReset: () => void;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function getInitials(name: string): string {
  const clean = name.replace(/[^\p{L}\p{N}\s]+/gu, ' ').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export function PlayView({
  settings,
  profile,
  mode,
  timeControlId,
  aiId,
  playerSidePreference,
  initialFen,
  onlineRoom,
  onlineColor,
  onChangeMode,
  onChangeTimeControl,
  onChangeAi,
  onChangeSide,
  onToggleSound,
  onGameFinished,
  onAnalyzeGame,
  onOpenOnline,
  onBackToTitle,
  onOnlineReset,
}: PlayViewProps) {
  const t = getCopy(settings.language);
  const isAr = settings.language === 'ar';

  const tc = useMemo(
    () => TIME_CONTROLS.find((x) => x.id === (mode === 'online' && onlineRoom ? onlineRoom.timeControlId : timeControlId)) ?? TIME_CONTROLS[5],
    [mode, onlineRoom, timeControlId]
  );
  const aiProfile = useMemo(() => AI_PROFILES.find((b) => b.id === aiId) ?? AI_PROFILES[2], [aiId]);

  const chessRef = useRef<Chess>(new Chess(initialFen || undefined));
  const startFenRef = useRef<string>(chessRef.current.fen());
  const [fen, setFen] = useState<string>(chessRef.current.fen());
  const [movesSan, setMovesSan] = useState<string[]>([]);
  const [movesUci, setMovesUci] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [playerColor, setPlayerColor] = useState<PieceColor>(() =>
    playerSidePreference === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : playerSidePreference
  );
  const [flipped, setFlipped] = useState<boolean>(playerColor === 'b');
  const [whiteMs, setWhiteMs] = useState<number>(tc.initialMs);
  const [blackMs, setBlackMs] = useState<number>(tc.initialMs);
  const [paused, setPaused] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [liveEval, setLiveEval] = useState<EngineScore | null>({ cp: 20 });
  const [confirmResign, setConfirmResign] = useState(false);
  const [endedGame, setEndedGame] = useState<SavedGame | null>(null);
  const [endDelta, setEndDelta] = useState<number>(0);
  const [drawNotice, setDrawNotice] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const recordedRef = useRef(false);

  const isOnline = mode === 'online' && Boolean(onlineRoom);

  // Sync game state to body[data-state]
  useEffect(() => {
    if (endedGame) document.body.dataset.state = 'gameover';
    else if (paused) document.body.dataset.state = 'paused';
    else document.body.dataset.state = 'playing';
  }, [endedGame, paused]);

  // Reset local board when starting fresh
  const startFreshGame = useCallback(
    (overrideSide?: PieceColor | 'random', overrideFen?: string) => {
      if (mode === 'online') {
        onOnlineReset();
      }
      const pref = overrideSide ?? playerSidePreference;
      const side: PieceColor = pref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : pref;
      const fresh = new Chess(overrideFen || undefined);
      chessRef.current = fresh;
      startFenRef.current = fresh.fen();
      setFen(fresh.fen());
      setMovesSan([]);
      setMovesUci([]);
      setLastMove(null);
      setPlayerColor(side);
      setFlipped(side === 'b');
      setWhiteMs(tc.initialMs);
      setBlackMs(tc.initialMs);
      setPaused(false);
      setThinking(false);
      setEndedGame(null);
      setConfirmResign(false);
      setMenuOpen(false);
      setDrawNotice(null);
      setSetupOpen(false);
      setLiveEval({ cp: 20 });
      recordedRef.current = false;
    },
    [mode, onOnlineReset, playerSidePreference, tc.initialMs]
  );

  // Apply initialFen if passed from Opening Explorer
  useEffect(() => {
    if (initialFen && mode !== 'online') {
      startFreshGame(playerSidePreference, initialFen);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFen]);

  // Sync online room state into board
  useEffect(() => {
    if (!isOnline || !onlineRoom) return;
    try {
      const c = new Chess(onlineRoom.fen);
      chessRef.current = c;
      setFen(onlineRoom.fen);
      setMovesSan(onlineRoom.movesSan);
      setMovesUci(onlineRoom.movesUci);
      if (onlineRoom.movesUci.length > 0) {
        const last = onlineRoom.movesUci[onlineRoom.movesUci.length - 1];
        setLastMove({ from: last.slice(0, 2), to: last.slice(2, 4) });
      }
      setWhiteMs(onlineRoom.whiteMs);
      setBlackMs(onlineRoom.blackMs);
      setFlipped(onlineColor === 'b');

      if (onlineRoom.status === 'finished' && onlineRoom.result && !recordedRef.current) {
        recordedRef.current = true;
        const myScore: 1 | 0.5 | 0 =
          onlineRoom.result === '1/2-1/2'
            ? 0.5
            : (onlineRoom.result === '1-0' && onlineColor === 'w') || (onlineRoom.result === '0-1' && onlineColor === 'b')
            ? 1
            : 0;
        const oppElo = onlineColor === 'w' ? onlineRoom.black?.elo ?? 1200 : onlineRoom.white?.elo ?? 1200;
        const delta = computeEloDelta(profile.elo, oppElo, myScore);
        const saved: SavedGame = {
          id: `game_${Date.now()}`,
          whiteName: onlineRoom.white?.name ?? 'White',
          blackName: onlineRoom.black?.name ?? 'Black',
          whiteElo: onlineRoom.white?.elo ?? 1200,
          blackElo: onlineRoom.black?.elo ?? 1200,
          playerColor: onlineColor,
          mode: 'online',
          timeControlId: onlineRoom.timeControlId,
          result: onlineRoom.result,
          termination: onlineRoom.termination || 'Finished',
          pgn: onlineRoom.pgn,
          movesSan: onlineRoom.movesSan,
          movesUci: onlineRoom.movesUci,
          finalFen: onlineRoom.fen,
          createdAt: Date.now(),
          eloDelta: delta,
        };
        setEndedGame(saved);
        setEndDelta(delta);
        if (myScore === 1) chessAudio.playVictory();
        else if (myScore === 0) chessAudio.playDefeat();
        onGameFinished(saved, delta);
      }
    } catch {
      // ignore invalid fen
    }
  }, [isOnline, onlineRoom, onlineColor, profile.elo, onGameFinished]);

  const finishLocalGame = useCallback(
    (result: '1-0' | '0-1' | '1/2-1/2', termination: string, finalSan?: string[], finalUci?: string[]) => {
      if (recordedRef.current) return;
      recordedRef.current = true;
      const sanList = finalSan ?? movesSan;
      const uciList = finalUci ?? movesUci;
      const myScore: 1 | 0.5 | 0 =
        mode === 'local'
          ? 0.5
          : result === '1/2-1/2'
          ? 0.5
          : (result === '1-0' && playerColor === 'w') || (result === '0-1' && playerColor === 'b')
          ? 1
          : 0;
      const delta = mode === 'ai' ? computeEloDelta(profile.elo, aiProfile.rating, myScore) : 0;

      const saved: SavedGame = {
        id: `game_${Date.now()}`,
        whiteName: mode === 'ai' ? (playerColor === 'w' ? profile.name : aiProfile.name) : t.white,
        blackName: mode === 'ai' ? (playerColor === 'b' ? profile.name : aiProfile.name) : t.black,
        whiteElo: mode === 'ai' ? (playerColor === 'w' ? profile.elo : aiProfile.rating) : profile.elo,
        blackElo: mode === 'ai' ? (playerColor === 'b' ? profile.elo : aiProfile.rating) : profile.elo,
        playerColor: mode === 'local' ? 'both' : playerColor,
        mode,
        timeControlId,
        result,
        termination,
        pgn: chessRef.current.pgn(),
        movesSan: [...sanList],
        movesUci: [...uciList],
        initialFen:
          startFenRef.current !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
            ? startFenRef.current
            : undefined,
        finalFen: chessRef.current.fen(),
        createdAt: Date.now(),
        aiLevel: mode === 'ai' ? aiProfile.skillLevel : undefined,
        eloDelta: delta,
      };
      setEndedGame(saved);
      setEndDelta(delta);
      if (mode === 'ai') {
        if (myScore === 1) chessAudio.playVictory();
        else if (myScore === 0) chessAudio.playDefeat();
      } else {
        chessAudio.playVictory();
      }
      onGameFinished(saved, delta);
    },
    [aiProfile, mode, movesSan, movesUci, onGameFinished, playerColor, profile.elo, profile.name, t.black, t.white, timeControlId]
  );

  // Execute a move locally (shared by player and AI)
  const applyLocalMove = useCallback(
    (from: string, to: string, promotion?: PieceType): boolean => {
      const c = chessRef.current;
      try {
        const mv = c.move({ from, to, promotion });
        if (!mv) {
          chessAudio.playIllegal();
          return false;
        }
        const nextSan = [...movesSan, mv.san];
        const nextUci = [...movesUci, `${mv.from}${mv.to}${mv.promotion ?? ''}`];
        setFen(c.fen());
        setMovesSan(nextSan);
        setMovesUci(nextUci);
        setLastMove({ from: mv.from, to: mv.to });
        setDrawNotice(null);
        setSetupOpen(false);

        // Apply clock increment
        if (tc.initialMs > 0 && tc.incrementMs > 0) {
          if (mv.color === 'w') setWhiteMs((v) => v + tc.incrementMs);
          else setBlackMs((v) => v + tc.incrementMs);
        }

        // Tactile sound feedback
        if (c.isCheck()) chessAudio.playCheck();
        else if (mv.promotion) chessAudio.playPromotion();
        else if (mv.flags.includes('k') || mv.flags.includes('q')) chessAudio.playCastle();
        else if (mv.captured) chessAudio.playCapture();
        else chessAudio.playMove();

        if (c.isCheckmate()) {
          window.setTimeout(() => {
            finishLocalGame(mv.color === 'w' ? '1-0' : '0-1', 'Checkmate', nextSan, nextUci);
          }, 360);
        } else if (c.isStalemate()) {
          finishLocalGame('1/2-1/2', 'Stalemate', nextSan, nextUci);
        } else if (c.isDraw()) {
          finishLocalGame('1/2-1/2', 'Draw', nextSan, nextUci);
        }
        return true;
      } catch {
        chessAudio.playIllegal();
        return false;
      }
    },
    [finishLocalGame, movesSan, movesUci, tc.incrementMs, tc.initialMs]
  );

  const handlePlayerMove = useCallback(
    (move: { from: string; to: string; promotion?: PieceType }) => {
      if (paused || endedGame || thinking) return false;
      if (isOnline && onlineRoom) {
        onlineClient.send({
          type: 'move',
          from: move.from,
          to: move.to,
          promotion: move.promotion,
        });
        chessAudio.playMove();
        return true;
      }
      return applyLocalMove(move.from, move.to, move.promotion);
    },
    [applyLocalMove, endedGame, isOnline, onlineRoom, paused, thinking]
  );

  // Automatic Stockfish AI move when it's AI's turn
  useEffect(() => {
    if (isOnline || mode !== 'ai' || paused || endedGame) return;
    const c = chessRef.current;
    if (c.isGameOver() || c.turn() === playerColor) return;

    let cancelled = false;
    setThinking(true);
    const delay = window.setTimeout(async () => {
      const uci = await stockfishClient.getAiMove(
        c.fen(),
        aiProfile.skillLevel,
        aiProfile.depth,
        aiProfile.moveTimeMs
      );
      if (cancelled || !uci || paused || endedGame) {
        setThinking(false);
        return;
      }
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promo = (uci[4] as PieceType | undefined) ?? undefined;
      applyLocalMove(from, to, promo);
      setThinking(false);
    }, 360);

    return () => {
      cancelled = true;
      window.clearTimeout(delay);
    };
  }, [fen, mode, isOnline, paused, endedGame, playerColor, aiProfile, applyLocalMove]);

  // Live Stockfish eval bar update (runs asynchronously in worker, never blocks UI)
  useEffect(() => {
    if (!settings.showEvalBar || endedGame || paused) return;
    let active = true;
    const tmr = window.setTimeout(() => {
      stockfishClient
        .evaluatePosition(fen, 8, 1)
        .then((res) => {
          if (active && res.lines[0]) {
            setLiveEval(res.lines[0].score);
          }
        })
        .catch(() => {});
    }, 120);
    return () => {
      active = false;
      window.clearTimeout(tmr);
    };
  }, [fen, settings.showEvalBar, endedGame, paused]);

  // Live digital clock countdown
  useEffect(() => {
    if (paused || endedGame || tc.initialMs === 0 || movesSan.length === 0) return;
    if (isOnline && onlineRoom?.status !== 'playing') return;
    const interval = window.setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        setWhiteMs((prev) => {
          const next = Math.max(0, prev - 250);
          if (next === 0 && !isOnline) finishLocalGame('0-1', 'Timeout');
          return next;
        });
      } else {
        setBlackMs((prev) => {
          const next = Math.max(0, prev - 250);
          if (next === 0 && !isOnline) finishLocalGame('1-0', 'Timeout');
          return next;
        });
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [paused, endedGame, tc.initialMs, movesSan.length, isOnline, onlineRoom?.status, finishLocalGame]);

  // Auto-dismiss brief draw notice toast
  useEffect(() => {
    if (!drawNotice) return;
    const tmr = window.setTimeout(() => setDrawNotice(null), 3200);
    return () => window.clearTimeout(tmr);
  }, [drawNotice]);

  // Keyboard shortcuts: F flip, Escape close menu or pause, P pause, M mute
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key.toLowerCase() === 'f') {
        setFlipped((v) => !v);
      } else if (e.key === 'Escape') {
        if (confirmResign) setConfirmResign(false);
        else if (menuOpen) setMenuOpen(false);
        else if (!endedGame && !isOnline) setPaused((v) => !v);
      } else if (e.key.toLowerCase() === 'p') {
        if (!endedGame && !isOnline && !menuOpen) setPaused((v) => !v);
      } else if (e.key.toLowerCase() === 'm') {
        onToggleSound();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmResign, endedGame, isOnline, menuOpen, onToggleSound]);

  const handleUndo = () => {
    if (isOnline || endedGame || thinking) return;
    const c = chessRef.current;
    if (movesSan.length === 0) return;
    const steps = mode === 'ai' && movesSan.length >= 2 && c.turn() === playerColor ? 2 : 1;
    let count = 0;
    for (let i = 0; i < steps; i++) {
      if (c.undo()) count++;
    }
    if (count > 0) {
      setFen(c.fen());
      setMovesSan((prev) => prev.slice(0, prev.length - count));
      setMovesUci((prev) => {
        const sliced = prev.slice(0, prev.length - count);
        if (sliced.length > 0) {
          const last = sliced[sliced.length - 1];
          setLastMove({ from: last.slice(0, 2), to: last.slice(2, 4) });
        } else {
          setLastMove(null);
        }
        return sliced;
      });
    }
  };

  const handleOfferDraw = () => {
    if (endedGame) return;
    if (isOnline) {
      onlineClient.send({ type: 'offer_draw' });
      setDrawNotice(isAr ? 'تم إرسال عرض التعادل للخصم.' : 'Draw offer sent.');
      return;
    }
    // AI accepts draw only if position is balanced or AI is worse
    const score = liveEval?.cp ?? 0;
    const aiIsWhite = playerColor === 'b';
    const aiEval = aiIsWhite ? score : -score;
    if (mode === 'local' || aiEval <= 40) {
      finishLocalGame('1/2-1/2', 'Agreement');
    } else {
      setDrawNotice(isAr ? 'رفض الخصم عرض التعادل.' : 'Opponent declined the draw.');
    }
  };

  const handleResign = () => {
    setConfirmResign(false);
    if (isOnline) {
      onlineClient.send({ type: 'resign' });
      return;
    }
    const resigningColor = mode === 'local' ? chessRef.current.turn() : playerColor;
    finishLocalGame(resigningColor === 'w' ? '0-1' : '1-0', 'Resignation');
  };

  const topIsWhite = flipped;
  const topName = isOnline
    ? topIsWhite
      ? onlineRoom?.white?.name ?? 'White'
      : onlineRoom?.black?.name ?? 'Black'
    : mode === 'ai'
    ? topIsWhite
      ? playerColor === 'w'
        ? profile.name
        : isAr
        ? aiProfile.nameAr
        : aiProfile.name
      : playerColor === 'b'
      ? profile.name
      : isAr
      ? aiProfile.nameAr
      : aiProfile.name
    : topIsWhite
    ? t.white
    : t.black;

  const bottomName = isOnline
    ? topIsWhite
      ? onlineRoom?.black?.name ?? 'Black'
      : onlineRoom?.white?.name ?? 'White'
    : mode === 'ai'
    ? topIsWhite
      ? playerColor === 'b'
        ? profile.name
        : isAr
        ? aiProfile.nameAr
        : aiProfile.name
      : playerColor === 'w'
      ? profile.name
      : isAr
      ? aiProfile.nameAr
      : aiProfile.name
    : topIsWhite
    ? t.black
    : t.white;

  const topClock = topIsWhite ? whiteMs : blackMs;
  const bottomClock = topIsWhite ? blackMs : whiteMs;
  const turn = chessRef.current.turn();
  const topActive = !endedGame && !paused && ((topIsWhite && turn === 'w') || (!topIsWhite && turn === 'b'));
  const bottomActive = !endedGame && !paused && ((!topIsWhite && turn === 'w') || (topIsWhite && turn === 'b'));

  const allowedMoveColor: PieceColor | 'both' = isOnline
    ? onlineColor
    : mode === 'ai'
    ? playerColor
    : 'both';

  // Responsive board dimension: maximizes space in portrait, desktop, and short landscape phones
  const boardSizeClass =
    'w-[min(calc(100vw_-_16px),calc(100dvh_-_124px),740px)] sm:w-[min(calc(100vw_-_32px),calc(100dvh_-_144px),740px)] [@media(orientation:landscape)_and_(max-height:520px)]:w-[min(calc(100dvh_-_16px),calc(100vw_-_300px),496px)]';

  return (
    <div className="fixed inset-0 w-full h-[100dvh] bg-[var(--surface-canvas)] overflow-hidden select-none flex items-center justify-center p-2 sm:p-3">
      {/* Main Fullscreen Focus Stage (vertical on portrait/desktop, 3-column on short landscape phones) */}
      <div className="flex flex-col items-center justify-center gap-2 sm:gap-2.5 [@media(orientation:landscape)_and_(max-height:520px)]:grid [@media(orientation:landscape)_and_(max-height:520px)]:grid-cols-[minmax(120px,1fr)_auto_minmax(120px,1fr)] [@media(orientation:landscape)_and_(max-height:520px)]:items-center [@media(orientation:landscape)_and_(max-height:520px)]:gap-3 w-full max-w-5xl">
        {/* Opponent Strip: ONLY Avatar, Name & Remaining Clock */}
        <div
          className={`flex items-center justify-between gap-2.5 px-2.5 sm:px-3 h-11 sm:h-12 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] ${boardSizeClass} [@media(orientation:landscape)_and_(max-height:520px)]:w-full [@media(orientation:landscape)_and_(max-height:520px)]:h-auto [@media(orientation:landscape)_and_(max-height:520px)]:flex-col [@media(orientation:landscape)_and_(max-height:520px)]:items-stretch [@media(orientation:landscape)_and_(max-height:520px)]:p-3 [@media(orientation:landscape)_and_(max-height:520px)]:gap-3 [@media(orientation:landscape)_and_(max-height:520px)]:self-start`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-bold border transition-colors ${
                topIsWhite
                  ? 'bg-[#e8e3d5] text-[#22201d] border-black/15'
                  : 'bg-[#3c3935] text-[#f0ece3] border-white/15'
              } ${thinking && mode === 'ai' && topActive ? 'ring-2 ring-[var(--accent-emerald)]' : ''}`}
              aria-hidden="true"
            >
              {getInitials(topName)}
            </div>
            <span className="font-semibold text-sm truncate text-[var(--text-primary)]">{topName}</span>
          </div>

          {tc.initialMs > 0 && (
            <div
              className={`px-3 py-1 rounded-lg font-mono-num text-base sm:text-lg font-bold tracking-tight shrink-0 text-center tabular-nums transition-colors ${
                topActive
                  ? topClock < 20_000
                    ? 'bg-red-600 text-white'
                    : 'bg-[var(--text-primary)] text-[var(--surface-canvas)]'
                  : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
              }`}
              data-testid="opponent-clock"
            >
              {formatClock(topClock)}
            </div>
          )}
        </div>

        {/* Large Centered Interactive 2D Chessboard */}
        <div className={`${boardSizeClass} aspect-square shrink-0 mx-auto`}>
          <ChessBoard
            fen={fen}
            settings={settings}
            flipped={flipped}
            interactive={!paused && !endedGame && !thinking}
            allowedColor={allowedMoveColor}
            lastMove={lastMove}
            onMove={handlePlayerMove}
            testId="play-chess-board"
          />
        </div>

        {/* Player Strip: Avatar, Name, Remaining Clock & Small Menu Button */}
        <div
          className={`flex items-center justify-between gap-2.5 px-2.5 sm:px-3 h-11 sm:h-12 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] ${boardSizeClass} [@media(orientation:landscape)_and_(max-height:520px)]:w-full [@media(orientation:landscape)_and_(max-height:520px)]:h-auto [@media(orientation:landscape)_and_(max-height:520px)]:flex-col [@media(orientation:landscape)_and_(max-height:520px)]:items-stretch [@media(orientation:landscape)_and_(max-height:520px)]:p-3 [@media(orientation:landscape)_and_(max-height:520px)]:gap-3 [@media(orientation:landscape)_and_(max-height:520px)]:self-end`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-bold border ${
                !topIsWhite
                  ? 'bg-[#e8e3d5] text-[#22201d] border-black/15'
                  : 'bg-[#3c3935] text-[#f0ece3] border-white/15'
              }`}
              aria-hidden="true"
            >
              {getInitials(bottomName)}
            </div>
            <span className="font-semibold text-sm truncate text-[var(--text-primary)]">{bottomName}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0 [@media(orientation:landscape)_and_(max-height:520px)]:justify-between">
            {tc.initialMs > 0 && (
              <div
                className={`px-3 py-1 rounded-lg font-mono-num text-base sm:text-lg font-bold tracking-tight shrink-0 text-center tabular-nums transition-colors ${
                  bottomActive
                    ? bottomClock < 20_000
                      ? 'bg-red-600 text-white'
                      : 'bg-[var(--text-primary)] text-[var(--surface-canvas)]'
                    : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                }`}
                data-testid="player-clock"
              >
                {formatClock(bottomClock)}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={isAr ? 'قائمة المباراة' : 'Game menu'}
              title={isAr ? 'قائمة المباراة' : 'Game menu'}
              data-testid="game-menu-button"
              className="w-9 h-9 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/70 text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-emerald)]"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Transient Draw Offer Decline / Sent Notice */}
      {drawNotice && (
        <div className="fixed bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] shadow-xl pointer-events-none animate-modal-rise">
          {drawNotice}
        </div>
      )}

      {/* Incoming Online Draw Offer Banner (only when opponent actively offers a draw) */}
      {isOnline && onlineRoom?.drawOfferBy && onlineRoom.drawOfferBy !== onlineColor && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] shadow-2xl">
          <span className="text-xs sm:text-sm font-medium whitespace-nowrap">
            {isAr ? 'عرض عليك الخصم التعادل.' : 'Opponent offered a draw.'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onlineClient.send({ type: 'accept_draw' })}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent-emerald)] text-[#061811] cursor-pointer"
            >
              {t.confirm}
            </button>
            <button
              type="button"
              onClick={() => onlineClient.send({ type: 'decline_draw' })}
              className="px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] cursor-pointer"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {/* Compact In-Game Menu Modal */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-xs rounded-2xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-4 shadow-2xl animate-modal-rise flex flex-col gap-3 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {isAr ? 'قائمة المباراة' : 'Game Menu'}
              </h2>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="w-8 h-8 rounded-md hover:bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Primary Match Actions: Resign & Offer Draw */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(endedGame) || movesSan.length === 0}
                onClick={() => {
                  setMenuOpen(false);
                  handleOfferDraw();
                }}
                className="h-11 px-3 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/70 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Handshake className="w-4 h-4" />
                <span>{t.draw}</span>
              </button>
              <button
                type="button"
                disabled={Boolean(endedGame)}
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmResign(true);
                }}
                className="h-11 px-3 rounded-lg bg-red-600/15 hover:bg-red-600/25 text-red-400 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Flag className="w-4 h-4" />
                <span>{t.resign}</span>
              </button>
            </div>

            {/* Essential Board Controls */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setFlipped((v) => !v);
                  setMenuOpen(false);
                }}
                className="h-10 px-3 rounded-lg bg-[var(--surface-elevated)]/70 hover:bg-[var(--surface-elevated)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>{t.flipBoard}</span>
              </button>
              <button
                type="button"
                onClick={onToggleSound}
                className="h-10 px-3 rounded-lg bg-[var(--surface-elevated)]/70 hover:bg-[var(--surface-elevated)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {settings.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-[var(--text-secondary)]" />}
                <span>{settings.soundEnabled ? (isAr ? 'الصوت: مفعّل' : 'Sound: On') : isAr ? 'الصوت: صامت' : 'Sound: Off'}</span>
              </button>

              {!isOnline && (
                <button
                  type="button"
                  disabled={movesSan.length === 0 || Boolean(endedGame)}
                  onClick={() => {
                    handleUndo();
                    setMenuOpen(false);
                  }}
                  className="h-10 px-3 rounded-lg bg-[var(--surface-elevated)]/70 hover:bg-[var(--surface-elevated)] disabled:opacity-40 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>{t.undo}</span>
                </button>
              )}

              {!isOnline && (
                <button
                  type="button"
                  disabled={Boolean(endedGame)}
                  onClick={() => {
                    setMenuOpen(false);
                    setPaused((v) => !v);
                  }}
                  className="h-10 px-3 rounded-lg bg-[var(--surface-elevated)]/70 hover:bg-[var(--surface-elevated)] disabled:opacity-40 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>{paused ? t.resume : t.pause}</span>
                </button>
              )}
            </div>

            {/* New Game */}
            <button
              type="button"
              onClick={() => startFreshGame()}
              className="h-10 px-3 rounded-lg bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-[#061811] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t.newGame}</span>
            </button>

            {/* Collapsible Match Setup (only when offline / local) */}
            {!isOnline && (
              <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setSetupOpen((v) => !v)}
                  className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-1 py-0.5 cursor-pointer"
                >
                  <span>{t.matchSetup}</span>
                  {setupOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>

                {setupOpen && (
                  <div className="flex flex-col gap-2 pt-1">
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--surface-elevated)]">
                      <button
                        type="button"
                        onClick={() => {
                          onChangeMode('ai');
                          startFreshGame();
                        }}
                        className={`py-1.5 text-[11px] font-semibold rounded-md cursor-pointer ${
                          mode === 'ai' ? 'bg-[var(--surface-panel)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {t.vsAi}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeMode('local');
                          startFreshGame();
                        }}
                        className={`py-1.5 text-[11px] font-semibold rounded-md cursor-pointer ${
                          mode === 'local' ? 'bg-[var(--surface-panel)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {t.local2p}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenOnline();
                        }}
                        className="py-1.5 text-[11px] font-semibold rounded-md text-[var(--accent-emerald)] cursor-pointer"
                      >
                        {t.online}
                      </button>
                    </div>

                    {mode === 'ai' && (
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={t.aiOpponent}
                          value={aiId}
                          onChange={(e) => onChangeAi(e.target.value)}
                          className="flex-1 h-9 px-2 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                        >
                          {AI_PROFILES.map((bot) => (
                            <option key={bot.id} value={bot.id}>
                              {isAr ? bot.nameAr : bot.name} ({bot.rating})
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={t.chooseSide}
                          value={playerSidePreference}
                          onChange={(e) => {
                            const s = e.target.value as PieceColor | 'random';
                            onChangeSide(s);
                            startFreshGame(s);
                          }}
                          className="h-9 px-2 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                        >
                          <option value="w">{t.white}</option>
                          <option value="b">{t.black}</option>
                          <option value="random">{t.random}</option>
                        </select>
                      </div>
                    )}

                    <select
                      aria-label={t.timeControl}
                      value={timeControlId}
                      onChange={(e) => {
                        onChangeTimeControl(e.target.value);
                        const nextTc = TIME_CONTROLS.find((x) => x.id === e.target.value);
                        if (nextTc && movesSan.length === 0) {
                          setWhiteMs(nextTc.initialMs);
                          setBlackMs(nextTc.initialMs);
                        }
                      }}
                      className="h-9 px-2 rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                    >
                      {TIME_CONTROLS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {isAr ? opt.labelAr : opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Back to Home */}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onBackToTitle();
              }}
              className="h-9 rounded-lg border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>{t.mainMenu}</span>
            </button>
          </div>
        </div>
      )}

      {/* Resign Confirmation Modal */}
      {confirmResign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-xs rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-5 shadow-2xl animate-modal-rise flex flex-col gap-4">
            <h3 className="text-base font-bold">{t.confirmResign}</h3>
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setConfirmResign(false)}
                className="px-4 py-2 text-sm rounded-md bg-[var(--surface-elevated)] cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleResign}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-red-600 text-white cursor-pointer"
              >
                {t.resign}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {paused && !endedGame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-xs rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-6 shadow-2xl animate-modal-rise flex flex-col gap-3">
            <h2 className="font-display text-2xl font-bold text-center">{t.pausedTitle}</h2>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="h-11 rounded-md bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-white font-semibold cursor-pointer"
            >
              {t.resume}
            </button>
            <button
              type="button"
              onClick={() => startFreshGame()}
              className="h-11 rounded-md bg-[var(--surface-elevated)] font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {t.newGame}
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="h-10 rounded-md text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {t.mainMenu}
            </button>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {endedGame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm rounded-xl bg-[var(--surface-panel)] border border-[var(--border-subtle)] p-6 shadow-2xl animate-checkmate-pop flex flex-col gap-5 text-center">
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-3xl font-bold">
                {endedGame.result === '1/2-1/2'
                  ? t.drawResult
                  : mode === 'local'
                  ? endedGame.result === '1-0'
                    ? `${t.white} ${t.victory}`
                    : `${t.black} ${t.victory}`
                  : (endedGame.result === '1-0' && endedGame.playerColor === 'w') ||
                    (endedGame.result === '0-1' && endedGame.playerColor === 'b')
                  ? t.victory
                  : t.defeat}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                {endedGame.termination} · {endedGame.result}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 py-3 border-y border-[var(--border-subtle)]">
              <div className="flex flex-col">
                <span className="text-xs text-[var(--text-secondary)]">{t.moves}</span>
                <span className="text-lg font-bold tabular-nums">{endedGame.movesSan.length}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-[var(--text-secondary)]">ELO</span>
                <span
                  className={`text-lg font-bold tabular-nums ${
                    endDelta > 0 ? 'text-emerald-500' : endDelta < 0 ? 'text-red-500' : ''
                  }`}
                >
                  {endDelta > 0 ? `+${endDelta}` : endDelta === 0 ? '—' : endDelta}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs text-[var(--text-secondary)]">XP</span>
                <span className="text-lg font-bold tabular-nums text-amber-500">
                  +{endedGame.result === '1/2-1/2' ? 35 : endDelta >= 0 ? 75 : 25}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onAnalyzeGame(endedGame)}
                className="h-12 rounded-md bg-[var(--accent-emerald)] hover:bg-[var(--accent-emerald-hover)] text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
                {t.analyzeThisGame}
              </button>
              <button
                type="button"
                onClick={() => startFreshGame()}
                className="h-11 rounded-md bg-[var(--surface-elevated)] hover:bg-[var(--border-subtle)]/60 font-semibold cursor-pointer"
              >
                {t.playAgain}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
