import React, { useMemo, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';
import { CLASSIFICATION_META } from '../game/analysis';
import { resolveBoardColors } from '../game/themes';
import {
  AppSettings,
  BoardArrow,
  MoveClassification,
  PieceColor,
  PieceType,
} from '../game/types';
import { resolvePieceSet } from '../game/pieceThemes';
import { ChessPiece } from './ChessPieces';

interface ChessBoardProps {
  fen: string;
  settings: AppSettings;
  flipped?: boolean;
  interactive?: boolean;
  allowedColor?: PieceColor | 'both';
  lastMove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  badgeSquare?: { square: string; classification: MoveClassification } | null;
  onMove?: (move: { from: string; to: string; promotion?: PieceType }) => boolean | void;
  testId?: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToCoords(sq: string, flipped: boolean): { col: number; row: number } {
  const fIdx = FILES.indexOf(sq[0]);
  const rIdx = RANKS.indexOf(sq[1]);
  return {
    col: flipped ? 7 - fIdx : fIdx,
    row: flipped ? 7 - rIdx : rIdx,
  };
}

export function ChessBoard({
  fen,
  settings,
  flipped = false,
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  arrows = [],
  badgeSquare = null,
  onMove,
  testId = 'chess-board',
}: ChessBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [dragging, setDragging] = useState<{
    from: Square;
    piece: { type: PieceType; color: PieceColor };
    x: number;
    y: number;
  } | null>(null);
  const [promotionPending, setPromotionPending] = useState<{
    from: Square;
    to: Square;
    color: PieceColor;
  } | null>(null);

  const theme = useMemo(
    () =>
      resolveBoardColors(
        settings.boardTheme,
        settings.customLightSquare,
        settings.customDarkSquare,
        settings.highlightStyle || 'classic'
      ),
    [settings.boardTheme, settings.customLightSquare, settings.customDarkSquare, settings.highlightStyle]
  );

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalMovesFromSelected = useMemo(() => {
    if (!selectedSquare) return [];
    return chess.moves({ square: selectedSquare, verbose: true });
  }, [chess, selectedSquare]);

  const legalTargetSet = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const m of legalMovesFromSelected) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [legalMovesFromSelected]);

  const kingInCheckSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === turn) {
          return piece.square;
        }
      }
    }
    return null;
  }, [chess]);

  const canMovePiece = (piece: { type: PieceType; color: PieceColor } | null | undefined): boolean => {
    if (!interactive || !onMove || !piece) return false;
    if (piece.color !== chess.turn()) return false;
    if (allowedColor !== 'both' && piece.color !== allowedColor) return false;
    return true;
  };

  const commitMove = (from: Square, to: Square) => {
    const moves = chess.moves({ square: from, verbose: true });
    const matching = moves.filter((m) => m.to === to);
    if (matching.length === 0) return false;

    const isPromotion = matching.some((m) => Boolean(m.promotion));
    if (isPromotion) {
      if (settings.autoQueen) {
        onMove?.({ from, to, promotion: 'q' });
        setSelectedSquare(null);
        return true;
      }
      const p = chess.get(from);
      if (p) {
        setPromotionPending({ from, to, color: p.color });
        return true;
      }
    }
    onMove?.({ from, to });
    setSelectedSquare(null);
    return true;
  };

  const getSquareAtPoint = (clientX: number, clientY: number): Square | null => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
    const col = Math.floor((x / rect.width) * 8);
    const row = Math.floor((y / rect.height) * 8);
    const file = flipped ? FILES[7 - col] : FILES[col];
    const rank = flipped ? RANKS[7 - row] : RANKS[row];
    return `${file}${rank}` as Square;
  };

  const handlePointerDown = (e: React.PointerEvent, sq: Square) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!interactive) return;

    const piece = chess.get(sq);

    // Clicking a target square when a piece is already selected
    if (selectedSquare && selectedSquare !== sq && legalTargetSet.has(sq)) {
      commitMove(selectedSquare, sq);
      return;
    }

    if (canMovePiece(piece) && piece) {
      setSelectedSquare(sq);
      const rect = boardRef.current?.getBoundingClientRect();
      if (rect) {
        setDragging({
          from: sq,
          piece: { type: piece.type, color: piece.color },
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
        try {
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        } catch {
          // ignore if pointer id is inactive or synthetic
        }
      }
    } else {
      setSelectedSquare(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    setDragging((prev) =>
      prev
        ? {
            ...prev,
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          }
        : null
    );
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragging) return;
    const targetSq = getSquareAtPoint(e.clientX, e.clientY);
    const fromSq = dragging.from;
    setDragging(null);
    if (targetSq && targetSq !== fromSq) {
      commitMove(fromSq, targetSq);
    }
  };

  const orderedRanks = flipped ? [...RANKS].reverse() : RANKS;
  const orderedFiles = flipped ? [...FILES].reverse() : FILES;

  const badgeMeta = badgeSquare ? CLASSIFICATION_META[badgeSquare.classification] : null;
  const badgeCoords = badgeSquare ? squareToCoords(badgeSquare.square, flipped) : null;

  return (
    <div className="relative w-full aspect-square select-none touch-none" dir="ltr">
      <div
        ref={boardRef}
        data-testid={testId}
        data-fen={fen}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDragging(null)}
        className="relative grid grid-cols-8 grid-rows-8 w-full h-full rounded-md overflow-hidden shadow-xl"
        style={{ border: `3px solid ${theme.frameBorder}` }}
      >
        {orderedRanks.map((rank, rIdx) =>
          orderedFiles.map((file, fIdx) => {
            const sq = `${file}${rank}` as Square;
            const piece = chess.get(sq);
            const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 0;
            const isLastMove = lastMove && (lastMove.from === sq || lastMove.to === sq);
            const isSelected = selectedSquare === sq;
            const isCheck = kingInCheckSquare === sq;
            const legalStyle = settings.legalMoveStyle || 'dots';
            const isLegalTarget = settings.showLegalMoves && legalStyle !== 'off' && legalTargetSet.has(sq);
            const isCaptureTarget = isLegalTarget && legalTargetSet.get(sq);
            const isDraggedFrom = dragging?.from === sq;
            const isJustMovedHere = lastMove?.to === sq;

            let bg = isLight ? theme.light : theme.dark;
            if (isLastMove) {
              bg = isLight ? theme.lastMoveLight : theme.lastMoveDark;
            }
            if (isSelected) {
              bg = isLight ? theme.selectedLight : theme.selectedDark;
            }

            return (
              <button
                key={sq}
                type="button"
                aria-label={`${sq}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ''}`}
                data-square={sq}
                onPointerDown={(e) => handlePointerDown(e, sq)}
                className="relative w-full h-full flex items-center justify-center p-0 border-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-300 cursor-pointer"
                style={{
                  backgroundColor: bg,
                  boxShadow: isCheck
                    ? 'inset 0 0 22px 6px rgba(215, 50, 45, 0.88)'
                    : undefined,
                }}
              >
                {/* Rank coordinate */}
                {settings.showCoordinates && fIdx === 0 && (
                  <span
                    className="absolute top-0.5 left-1 text-[10px] font-bold leading-none pointer-events-none opacity-85"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                  >
                    {rank}
                  </span>
                )}
                {/* File coordinate */}
                {settings.showCoordinates && rIdx === 7 && (
                  <span
                    className="absolute bottom-0.5 right-1 text-[10px] font-bold leading-none pointer-events-none opacity-85"
                    style={{ color: isLight ? theme.coordLight : theme.coordDark }}
                  >
                    {file}
                  </span>
                )}

                {/* Legal move dot / ring / capture ring */}
                {isLegalTarget && !isCaptureTarget && legalStyle === 'dots' && (
                  <span
                    className="absolute w-[28%] h-[28%] rounded-full pointer-events-none"
                    style={{ backgroundColor: 'rgba(18, 28, 24, 0.28)' }}
                  />
                )}
                {isLegalTarget && !isCaptureTarget && legalStyle === 'rings' && (
                  <span
                    className="absolute w-[42%] h-[42%] rounded-full pointer-events-none"
                    style={{ border: '3px solid rgba(18, 28, 24, 0.34)' }}
                  />
                )}
                {isCaptureTarget && (
                  <span
                    className="absolute inset-[5%] rounded-full pointer-events-none"
                    style={{ border: '4px solid rgba(18, 28, 24, 0.36)' }}
                  />
                )}

                {/* Brilliant move subtle shimmer ring */}
                {badgeSquare?.square === sq && badgeSquare.classification === 'brilliant' && (
                  <span
                    className="absolute inset-[6%] rounded-full pointer-events-none animate-brilliant-ring"
                    style={{ border: '3px solid #1baca6' }}
                  />
                )}

                {/* Piece */}
                {piece && !isDraggedFrom && (
                  <div
                    key={isJustMovedHere ? `${sq}-${fen.split(' ')[1]}` : undefined}
                    className={`w-[86%] h-[86%] flex items-center justify-center transition-transform ${
                      isJustMovedHere && settings.animationSpeed !== 'off' ? 'animate-piece-arrive' : ''
                    }`}
                    style={{
                      transitionDuration:
                        settings.animationSpeed === 'off'
                          ? '0ms'
                          : settings.animationSpeed === 'fast'
                          ? '80ms'
                          : '140ms',
                    }}
                  >
                    <ChessPiece
                      type={piece.type}
                      color={piece.color}
                      pieceSet={resolvePieceSet(piece.color, settings)}
                      className="w-full h-full"
                    />
                  </div>
                )}
              </button>
            );
          })
        )}

        {/* SVG Best-Move / Threat Arrows Overlay */}
        {arrows.length > 0 && (
          <svg
            viewBox="0 0 800 800"
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
          >
            <defs>
              {arrows.map((a, idx) => (
                <marker
                  key={`m-${idx}`}
                  id={`arrow-head-${idx}`}
                  markerWidth="4.2"
                  markerHeight="4.2"
                  refX="2.8"
                  refY="2.1"
                  orient="auto"
                >
                  <polygon points="0 0, 4.2 2.1, 0 4.2" fill={a.color} />
                </marker>
              ))}
            </defs>
            {arrows.map((a, idx) => {
              const from = squareToCoords(a.from, flipped);
              const to = squareToCoords(a.to, flipped);
              const x1 = from.col * 100 + 50;
              const y1 = from.row * 100 + 50;
              const x2 = to.col * 100 + 50;
              const y2 = to.row * 100 + 50;
              const dx = x2 - x1;
              const dy = y2 - y1;
              const len = Math.hypot(dx, dy) || 1;
              const endX = x2 - (dx / len) * 26;
              const endY = y2 - (dy / len) * 26;
              const startX = x1 + (dx / len) * 14;
              const startY = y1 + (dy / len) * 14;
              return (
                <line
                  key={`a-${idx}`}
                  x1={startX}
                  y1={startY}
                  x2={endX}
                  y2={endY}
                  stroke={a.color}
                  strokeWidth="16"
                  strokeLinecap="round"
                  opacity={a.opacity ?? 0.82}
                  markerEnd={`url(#arrow-head-${idx})`}
                />
              );
            })}
          </svg>
        )}

        {/* Classification Corner Badge on Analyzed Move */}
        {badgeMeta && badgeCoords && (
          <div
            className="absolute z-20 pointer-events-none flex items-center justify-center rounded-full font-bold text-white shadow-md"
            style={{
              width: '26px',
              height: '26px',
              fontSize: '11px',
              backgroundColor: badgeMeta.color,
              left: `calc(${(badgeCoords.col + 1) * 12.5}% - 20px)`,
              top: `calc(${badgeCoords.row * 12.5}% - 5px)`,
              border: '2px solid #ffffff',
            }}
          >
            {badgeMeta.symbol}
          </div>
        )}

        {/* Floating Dragged Piece */}
        {dragging && (
          <div
            className="absolute z-30 pointer-events-none w-[13.5%] h-[13.5%]"
            style={{
              left: dragging.x,
              top: dragging.y,
              transform: 'translate(-50%, -50%) scale(1.08)',
            }}
          >
            <ChessPiece
              type={dragging.piece.type}
              color={dragging.piece.color}
              pieceSet={resolvePieceSet(dragging.piece.color, settings)}
              className="w-full h-full"
            />
          </div>
        )}
      </div>

      {/* Pawn Promotion Picker Modal */}
      {promotionPending && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 rounded-md">
          <div className="bg-[var(--surface-panel)] border border-[var(--border-subtle)] rounded-xl p-4 shadow-2xl animate-modal-rise">
            <div className="flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as PieceType[]).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  aria-label={`Promote to ${pt}`}
                  onClick={() => {
                    onMove?.({
                      from: promotionPending.from,
                      to: promotionPending.to,
                      promotion: pt,
                    });
                    setPromotionPending(null);
                    setSelectedSquare(null);
                  }}
                  className="w-14 h-14 rounded-lg flex items-center justify-center bg-[var(--surface-elevated)] hover:bg-emerald-600/20 border border-[var(--border-subtle)] cursor-pointer transition-colors"
                >
                  <ChessPiece
                    type={pt}
                    color={promotionPending.color}
                    pieceSet={resolvePieceSet(promotionPending.color, settings)}
                    className="w-11 h-11"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
