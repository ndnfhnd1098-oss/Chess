import { formatEvalScore, scoreToWinChance } from '../game/analysis';
import { EngineScore } from '../game/types';

export function EvalBar({
  score,
  flipped = false,
}: {
  score: EngineScore | null;
  flipped?: boolean;
}) {
  const whitePct = score ? Math.max(4, Math.min(96, scoreToWinChance(score))) : 50;
  const label = formatEvalScore(score);
  const whiteWinning = whitePct >= 50;

  return (
    <div
      className="relative w-7 sm:w-8 h-full rounded-md overflow-hidden border border-[var(--border-subtle)] bg-[#1f2624] shrink-0 select-none"
      aria-label={`Engine evaluation ${label}`}
      dir="ltr"
    >
      <div
        className="w-full absolute left-0 right-0 bg-[#ecebe4] transition-all duration-300 ease-out"
        style={{
          height: `${whitePct}%`,
          bottom: flipped ? undefined : 0,
          top: flipped ? 0 : undefined,
        }}
      />
      <span
        className={`absolute left-0 right-0 text-center text-[10px] font-bold font-mono-num leading-none px-0.5 ${
          whiteWinning ? 'text-[#1c2320]' : 'text-[#f2f4f2]'
        }`}
        style={
          whiteWinning
            ? flipped
              ? { top: '6px' }
              : { bottom: '6px' }
            : flipped
            ? { bottom: '6px' }
            : { top: '6px' }
        }
      >
        {label}
      </span>
    </div>
  );
}
