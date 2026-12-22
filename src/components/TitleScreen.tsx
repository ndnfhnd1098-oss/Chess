import { useEffect } from 'react';
import { getCopy } from '../i18n/translations';
import { AI_PROFILES, TIME_CONTROLS } from '../game/themes';
import { AppSettings } from '../game/types';

interface TitleScreenProps {
  settings: AppSettings;
  selectedTimeControlId: string;
  selectedAiId: string;
  onSelectTimeControl: (id: string) => void;
  onSelectAi: (id: string) => void;
  onStartAi: () => void;
  onOpenOnline: () => void;
  onOpenAnalysis: () => void;
  onToggleLanguage: () => void;
}

export function TitleScreen({
  settings,
  selectedTimeControlId,
  selectedAiId,
  onSelectTimeControl,
  onSelectAi,
  onStartAi,
  onOpenOnline,
  onOpenAnalysis,
  onToggleLanguage,
}: TitleScreenProps) {
  const t = getCopy(settings.language);
  const isAr = settings.language === 'ar';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartAi();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartAi]);

  const quickTimeOptions = TIME_CONTROLS.filter((tc) =>
    ['bullet-1-0', 'blitz-3-2', 'rapid-10-0', 'classical-30-0'].includes(tc.id)
  );

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden flex flex-col justify-between bg-[#0b1315] text-[#f2f5f3]">
      {/* Generated moody walnut & emerald chess key art backdrop */}
      <img
        src="/src/assets/images/title_chess_bg_1797969247914.jpg"
        alt="Handcrafted walnut and matte slate chessboard"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover object-right opacity-85 transition-transform duration-700 ${
          isAr ? 'scale-x-[-1]' : ''
        }`}
      />

      {/* Measured contrast scrim ensuring strong 4.5:1+ legibility over left/bottom negative space */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isAr
            ? 'linear-gradient(270deg, rgba(9,16,18,0.96) 0%, rgba(9,16,18,0.86) 44%, rgba(9,16,18,0.34) 76%, rgba(9,16,18,0.45) 100%)'
            : 'linear-gradient(90deg, rgba(9,16,18,0.96) 0%, rgba(9,16,18,0.86) 44%, rgba(9,16,18,0.34) 76%, rgba(9,16,18,0.45) 100%)',
        }}
      />

      {/* Minimal top-right language switcher (flat, low occlusion) */}
      <div className="relative z-10 flex items-center justify-end px-6 sm:px-10 pt-5">
        <button
          type="button"
          onClick={onToggleLanguage}
          className="px-3.5 py-2 min-h-[40px] text-sm font-medium text-[#d8e3de] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {isAr ? 'English' : 'العربية'}
        </button>
      </div>

      {/* Main focal lockup anchored in the calm negative-space region */}
      <main className="relative z-10 flex-1 flex items-center px-6 sm:px-12 lg:px-20 py-8">
        <div className="w-full max-w-xl flex flex-col items-start gap-7">
          {/* Bespoke inline SVG crest & display lockup */}
          <div className="flex flex-col items-start gap-4">
            <svg
              viewBox="0 0 340 72"
              className="w-[260px] sm:w-[320px] h-auto"
              role="img"
              aria-label="CHESS AI"
            >
              <g transform="translate(2, 6)">
                <rect x="0" y="0" width="56" height="56" rx="12" fill="#17382e" stroke="#3aa87d" strokeWidth="1.8" />
                <path
                  d="M28 11l3 5h-6l3-5zm-6 8h12l2 5-3 2v12l3 4H19l3-4V26l-3-2 3-5zm-5 27h22v3H17v-3z"
                  fill="#f3efe4"
                />
                <circle cx="28" cy="12" r="2.2" fill="#d9a441" />
              </g>
              <text
                x="72"
                y="46"
                fill="#f5f7f5"
                fontFamily="Fraunces, Georgia, serif"
                fontWeight="700"
                fontSize="44"
                letterSpacing="-0.02em"
              >
                CHESS AI
              </text>
            </svg>

            <p className="text-base sm:text-lg text-[#c2d0ca] leading-relaxed max-w-md">
              {t.tagline}
            </p>
          </div>

          {/* Quick time-control segmented strip */}
          <div className="flex flex-col gap-2 w-full">
            <span className="text-xs font-medium text-[#93a79f]">{t.timeControl}</span>
            <div className="flex flex-wrap gap-1.5">
              {quickTimeOptions.map((tc) => {
                const active = selectedTimeControlId === tc.id;
                return (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => onSelectTimeControl(tc.id)}
                    className={`px-3.5 py-2 min-h-[40px] rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'bg-[#2ea577] text-[#081612]'
                        : 'bg-white/8 text-[#d4dfda] hover:bg-white/14'
                    }`}
                  >
                    {isAr ? tc.labelAr : tc.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick AI Opponent selector */}
          <div className="flex flex-col gap-2 w-full max-w-md">
            <label htmlFor="title-ai-select" className="text-xs font-medium text-[#93a79f]">
              {t.aiOpponent}
            </label>
            <select
              id="title-ai-select"
              value={selectedAiId}
              onChange={(e) => onSelectAi(e.target.value)}
              className="w-full h-11 px-3.5 rounded-md bg-[#121c1f] border border-white/15 text-sm text-[#f2f5f3] focus:outline-none focus:border-[#2ea577]"
            >
              {AI_PROFILES.map((bot) => (
                <option key={bot.id} value={bot.id}>
                  {isAr ? bot.nameAr : bot.name} — {bot.rating} ELO
                </option>
              ))}
            </select>
          </div>

          {/* <= 3 Menu Actions total */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onStartAi}
              className="px-7 py-3.5 min-h-[48px] rounded-md bg-[#2ea577] hover:bg-[#38be8a] text-[#071611] font-bold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
            >
              {t.startPlaying}
            </button>
            <button
              type="button"
              onClick={onOpenOnline}
              className="px-5 py-3.5 min-h-[48px] rounded-md bg-white/10 hover:bg-white/16 text-[#f2f5f3] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.playOnline}
            </button>
            <button
              type="button"
              onClick={onOpenAnalysis}
              className="px-5 py-3.5 min-h-[48px] rounded-md bg-transparent hover:bg-white/10 text-[#c9d7d1] hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.freeAnalysis}
            </button>
          </div>
        </div>
      </main>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <footer className="relative z-10 px-6 sm:px-12 lg:px-20 pb-5">
        <p className="text-xs text-[#9cb0a8] tracking-wide">{t.controlHint}</p>
      </footer>
    </div>
  );
}
