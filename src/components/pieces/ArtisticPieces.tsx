import { PieceColor, PieceSetId, PieceType } from '../../game/types';

interface ArtisticPalette {
  body: string;
  bodyAlt: string;
  outline: string;
  accent: string;
  eye: string;
  glow: string;
}

const PALETTES: Record<Exclude<PieceSetId, 'staunton' | 'neo' | 'minimal' | 'wood'>, { w: ArtisticPalette; b: ArtisticPalette }> = {
  dragon: {
    w: { body: '#f7f1e3', bodyAlt: '#e1d3b4', outline: '#3a2216', accent: '#d97724', eye: '#b91c1c', glow: '#f59e0b' },
    b: { body: '#272026', bodyAlt: '#3e2d38', outline: '#0d090b', accent: '#e05a2b', eye: '#fbbf24', glow: '#ef4444' },
  },
  medieval: {
    w: { body: '#eef0ec', bodyAlt: '#c9d0c8', outline: '#252b2d', accent: '#b88a3c', eye: '#252b2d', glow: '#d9b15e' },
    b: { body: '#2d3134', bodyAlt: '#464d52', outline: '#101214', accent: '#c99c4e', eye: '#e5e7eb', glow: '#94a3b8' },
  },
  royal: {
    w: { body: '#fcf6e8', bodyAlt: '#eddca8', outline: '#453013', accent: '#c99a2e', eye: '#991b1b', glow: '#e5c158' },
    b: { body: '#221a18', bodyAlt: '#3d2c26', outline: '#e0bf6a', accent: '#d9ab43', eye: '#f59e0b', glow: '#d9ab43' },
  },
  egyptian: {
    w: { body: '#f8ecc9', bodyAlt: '#e6cb85', outline: '#3c2810', accent: '#1d7a85', eye: '#1d7a85', glow: '#c99a2e' },
    b: { body: '#1f232c', bodyAlt: '#313746', outline: '#d8b45c', accent: '#27a3b0', eye: '#f4c453', glow: '#27a3b0' },
  },
  darkfantasy: {
    w: { body: '#e9eef2', bodyAlt: '#c1cdd8', outline: '#222833', accent: '#6d5bd0', eye: '#4f46e5', glow: '#8b7be8' },
    b: { body: '#1b1721', bodyAlt: '#31263b', outline: '#09070c', accent: '#9b4dca', eye: '#38bdf8', glow: '#a855f7' },
  },
  futuristic: {
    w: { body: '#edf4f7', bodyAlt: '#b8ced9', outline: '#192933', accent: '#0ea5a4', eye: '#0284c7', glow: '#14b8a6' },
    b: { body: '#1a232b', bodyAlt: '#2e3e4d', outline: '#090f14', accent: '#38bdf8', eye: '#38bdf8', glow: '#0ea5e9' },
  },
  cartoon: {
    w: { body: '#fff8e7', bodyAlt: '#f7d996', outline: '#3a2b1c', accent: '#ef6b4b', eye: '#2a1f16', glow: '#f59e0b' },
    b: { body: '#3b4a62', bodyAlt: '#566b8a', outline: '#141a24', accent: '#fbbf24', eye: '#ffffff', glow: '#60a5fa' },
  },
};

export type ArtisticSetId = keyof typeof PALETTES;

export function isArtisticSet(id: PieceSetId): id is ArtisticSetId {
  return id in PALETTES;
}

export function ArtisticPieceSvg({
  type,
  color,
  setId,
  className = '',
}: {
  type: PieceType;
  color: PieceColor;
  setId: ArtisticSetId;
  className?: string;
}) {
  const p = PALETTES[setId][color];
  const s = {
    stroke: p.outline,
    strokeWidth: setId === 'cartoon' ? 2 : 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  return (
    <svg
      viewBox="0 0 45 45"
      className={`select-none pointer-events-none ${className}`}
      style={{ filter: `drop-shadow(0 1.5px 1.5px ${color === 'w' ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.48)'})` }}
      aria-hidden="true"
    >
      {setId === 'dragon' && renderDragon(type, p, s)}
      {setId === 'medieval' && renderMedieval(type, p, s)}
      {setId === 'royal' && renderRoyal(type, p, s)}
      {setId === 'egyptian' && renderEgyptian(type, p, s)}
      {setId === 'darkfantasy' && renderDarkFantasy(type, p, s)}
      {setId === 'futuristic' && renderFuturistic(type, p, s)}
      {setId === 'cartoon' && renderCartoon(type, p, s)}
    </svg>
  );
}

/* ---------------- 1. FANTASY DRAGON CHESS ---------------- */
function renderDragon(type: PieceType, p: ArtisticPalette, s: object) {
  switch (type) {
    case 'p': // Dragon Egg / Hatchling Crest
      return (
        <g>
          <path d="M12 39h21l-2-4H14l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M15 35c-2-7-1-17 7.5-22C31 18 32 28 30 35H15z" fill={p.body} {...s} />
          <path d="M22.5 13l-2 4 3 1-1.5 4 4 1-2.5 5" fill="none" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M16 25l6.5 4 6.5-4" fill="none" stroke={p.outline} strokeWidth="1.2" opacity="0.6" />
        </g>
      );
    case 'r': // Dragon Spire Keep with wings
      return (
        <g>
          <path d="M10 39h25l-1.5-4h-22L10 39z" fill={p.bodyAlt} {...s} />
          <path d="M13 35l1.5-15-4-6 6 2 3-7 3 6 3-6 3 7 6-2-4 6L32 35H13z" fill={p.body} {...s} />
          <path d="M19 35v-8a3.5 3.5 0 0 1 7 0v8" fill={p.accent} {...s} />
          <path d="M19 20l3.5-4 3.5 4" fill="none" stroke={p.eye} strokeWidth="1.4" />
        </g>
      );
    case 'n': // Fierce Dragon Head
      return (
        <g>
          <path d="M11 39h23l-1-4H13l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M16 35c0-6-3-10-3-15 0-5 5-8 10-8l3-5 1 5 6-4-2 7c3 2 5 6 4 11l-4 1-4-3c-2 2-3 5-3 11H16z" fill={p.body} {...s} />
          <path d="M22 12l-4 6 5 2" fill={p.accent} {...s} />
          <path d="M31 20l4-1-1 3" fill={p.accent} stroke={p.outline} strokeWidth="1" />
          <circle cx="24" cy="18" r="1.4" fill={p.eye} />
          <path d="M16 25c2-1 4 0 5 2M15 29c2-1 4 0 5 2" fill="none" stroke={p.accent} strokeWidth="1.3" />
        </g>
      );
    case 'b': // Draconic Claw Holding Ember
      return (
        <g>
          <path d="M11 39h23l-2-4H13l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M16 35c0-5-5-11-3-19l4 4 5.5-9 5.5 9 4-4c2 8-3 14-3 19H16z" fill={p.body} {...s} />
          <circle cx="22.5" cy="18.5" r="3.4" fill={p.accent} stroke={p.outline} strokeWidth="1.2" />
          <circle cx="22.5" cy="18.5" r="1.3" fill={p.eye} />
          <path d="M17.5 31h10" stroke={p.accent} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );
    case 'q': // Winged Wyvern Queen
      return (
        <g>
          <path d="M10 39h25l-2-4H12l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M14 35L6 21l7 2 3-11 6.5 6 6.5-6 3 11 7-2-8 14H14z" fill={p.body} {...s} />
          <path d="M15 35l4-14 3.5 5 3.5-5 4 14H15z" fill={p.accent} {...s} />
          <circle cx="22.5" cy="13" r="2.2" fill={p.eye} stroke={p.outline} strokeWidth="1" />
          <path d="M10 23l5 3M35 23l-5 3" stroke={p.outline} strokeWidth="1.2" />
        </g>
      );
    case 'k': // Elder Horned Dragon King
      return (
        <g>
          <path d="M9 39h27l-2-4H11l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M13 35l-4-11 6-1-4-10 8 4 3.5-10L26 17l8-4-4 10 6 1-4 11H13z" fill={p.body} {...s} />
          <path d="M17 35l2-13 3.5 4 3.5-4 2 13H17z" fill={p.accent} {...s} />
          <path d="M22.5 7v5M20 9.5h5" stroke={p.accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="19.5" cy="21" r="1.2" fill={p.eye} />
          <circle cx="25.5" cy="21" r="1.2" fill={p.eye} />
        </g>
      );
  }
}

/* ---------------- 2. MEDIEVAL CHESS ---------------- */
function renderMedieval(type: PieceType, p: ArtisticPalette, s: object) {
  switch (type) {
    case 'p': // Shielded Foot Soldier
      return (
        <g>
          <path d="M12 39h21l-1-3H13l-1 3z" fill={p.bodyAlt} {...s} />
          <path d="M14 36l2-15h13l2 15H14z" fill={p.body} {...s} />
          <circle cx="22.5" cy="14" r="5" fill={p.body} {...s} />
          <path d="M17 14h11" stroke={p.outline} strokeWidth="1.5" />
          <path d="M22.5 23v11M18 28h9" stroke={p.accent} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M16 22l6.5-2 6.5 2v7c0 3.5-6.5 6-6.5 6s-6.5-2.5-6.5-6v-7z" fill="none" stroke={p.outline} strokeWidth="1.3" />
        </g>
      );
    case 'r': // Heavy Castle Keep
      return (
        <g>
          <path d="M9 39h27v-3H9v3z" fill={p.bodyAlt} {...s} />
          <path d="M13 36l1-18h17l1 18H13z" fill={p.body} {...s} />
          <path d="M10 18V10h5v3h5v-3h5v3h5v-3h5v8H10z" fill={p.bodyAlt} {...s} />
          <path d="M19 36v-8a3.5 3.5 0 0 1 7 0v8" fill={p.outline} />
          <rect x="21.2" y="19" width="2.6" height="5" rx="0.5" fill={p.accent} />
        </g>
      );
    case 'n': // Armored Jousting Warhorse
      return (
        <g>
          <path d="M11 39h23l-1-3H12l-1 3z" fill={p.bodyAlt} {...s} />
          <path d="M15 36c0-8 2-12 4-16l-6-3-3 1 1-4 7-4 2-3 2 3c6 1 12 7 12 18v8H15z" fill={p.body} {...s} />
          <path d="M15 17l7-2 5 4-4 3-8-2z" fill={p.accent} {...s} />
          <path d="M26 11c3 4 4 10 4 25" fill="none" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M17 18h2.5" stroke={p.outline} strokeWidth="1.4" />
        </g>
      );
    case 'b': // Templar Bishop with Cross Mitre
      return (
        <g>
          <path d="M11 39h23l-1-3H12l-1 3z" fill={p.bodyAlt} {...s} />
          <path d="M15 36l2-13h11l2 13H15z" fill={p.body} {...s} />
          <path d="M16 23c0-7 6.5-15 6.5-15S29 16 29 23H16z" fill={p.body} {...s} />
          <path d="M22.5 13v8M19 17h7" stroke={p.accent} strokeWidth="2" strokeLinecap="round" />
          <path d="M17 29h11" stroke={p.accent} strokeWidth="1.6" />
        </g>
      );
    case 'q': // Warrior Queen with Crown & Sword Crest
      return (
        <g>
          <path d="M10 39h25l-1-3H11l-1 3z" fill={p.bodyAlt} {...s} />
          <path d="M14 36l2-15-5-10 7 6 4.5-9 4.5 9 7-6-5 10 2 15H14z" fill={p.body} {...s} />
          <path d="M22.5 22v12M19 25h7" stroke={p.accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="11" cy="10" r="1.7" fill={p.accent} stroke={p.outline} strokeWidth="1" />
          <circle cx="22.5" cy="7.5" r="2" fill={p.accent} stroke={p.outline} strokeWidth="1" />
          <circle cx="34" cy="10" r="1.7" fill={p.accent} stroke={p.outline} strokeWidth="1" />
        </g>
      );
    case 'k': // Monarch with Great Crown & Broadsword
      return (
        <g>
          <path d="M9 39h27l-1-3H10l-1 3z" fill={p.bodyAlt} {...s} />
          <path d="M13 36l-1-16h21l-1 16H13z" fill={p.body} {...s} />
          <path d="M12 20l-2-7 6 3 6.5-5 6.5 5 6-3-2 7H12z" fill={p.accent} {...s} />
          <path d="M22.5 5.5v7M19.5 8h6" stroke={p.accent} strokeWidth="2.1" strokeLinecap="round" />
          <path d="M22.5 22v11M18 26h9" stroke={p.accent} strokeWidth="1.9" strokeLinecap="round" />
        </g>
      );
  }
}

/* ---------------- 3. ROYAL IMPERIAL CHESS ---------------- */
function renderRoyal(type: PieceType, p: ArtisticPalette, s: object) {
  switch (type) {
    case 'p':
      return (
        <g>
          <path d="M12 39h21l-2-4H14l-2 4z" fill={p.accent} {...s} />
          <path d="M15 35c1-7 4-11 7.5-11s6.5 4 7.5 11H15z" fill={p.body} {...s} />
          <circle cx="22.5" cy="16" r="5.5" fill={p.body} {...s} />
          <circle cx="22.5" cy="16" r="2" fill={p.accent} />
          <path d="M17.5 26h10" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    case 'r':
      return (
        <g>
          <path d="M10 39h25l-1-3.5H11L10 39z" fill={p.accent} {...s} />
          <path d="M13 35.5l1-15h17l1 15H13z" fill={p.body} {...s} />
          <path d="M11 20.5c0-6 11.5-9.5 11.5-9.5s11.5 3.5 11.5 9.5H11z" fill={p.accent} {...s} />
          <circle cx="22.5" cy="8.5" r="2" fill={p.body} {...s} />
          <path d="M19 35.5v-8.5a3.5 3.5 0 0 1 7 0v8.5" fill={p.bodyAlt} {...s} />
        </g>
      );
    case 'n':
      return (
        <g>
          <path d="M11 39h23l-1.5-3.5h-20L11 39z" fill={p.accent} {...s} />
          <path d="M15 35.5c0-9 5-13 5-19l-5-1-3 3c-1-3 1-7 6-9l4-3 1 3c6 1 11 7 11 19v7H15z" fill={p.body} {...s} />
          <path d="M22 9c5 2 8 7 8 15" fill="none" stroke={p.accent} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="19" cy="14" r="1.4" fill={p.eye} />
          <path d="M16 30h15" stroke={p.accent} strokeWidth="1.6" />
        </g>
      );
    case 'b':
      return (
        <g>
          <path d="M11 39h23l-1.5-3.5h-20L11 39z" fill={p.accent} {...s} />
          <path d="M15.5 35.5c1-6 2.5-10 2.5-13 0-7 4.5-13 4.5-13s4.5 6 4.5 13c0 3 1.5 7 2.5 13H15.5z" fill={p.body} {...s} />
          <circle cx="22.5" cy="8" r="2.2" fill={p.accent} {...s} />
          <path d="M22.5 15v8M19 19h7" stroke={p.accent} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16 29.5h13" stroke={p.accent} strokeWidth="1.6" />
        </g>
      );
    case 'q':
      return (
        <g>
          <path d="M10 39h25l-1.5-3.5h-22L10 39z" fill={p.accent} {...s} />
          <path d="M12.5 35.5l-4-16 8 7 2.5-14 3.5 11 3.5-11 2.5 14 8-7-4 16H12.5z" fill={p.body} {...s} />
          <circle cx="8.5" cy="17" r="2" fill={p.accent} {...s} />
          <circle cx="19" cy="10.5" r="2" fill={p.accent} {...s} />
          <circle cx="26" cy="10.5" r="2" fill={p.accent} {...s} />
          <circle cx="36.5" cy="17" r="2" fill={p.accent} {...s} />
          <circle cx="22.5" cy="27" r="2.4" fill={p.eye} stroke={p.accent} strokeWidth="1.2" />
        </g>
      );
    case 'k':
      return (
        <g>
          <path d="M9.5 39h26l-1.5-3.5h-23L9.5 39z" fill={p.accent} {...s} />
          <path d="M12 35.5c-2-7-4-16 3-19 3-1 5 1 7.5 3 2.5-2 4.5-4 7.5-3 7 3 5 12 3 19H12z" fill={p.body} {...s} />
          <path d="M22.5 19V6.5M19 10h7" stroke={p.accent} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M13 28.5h19" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="22.5" cy="24" r="2" fill={p.eye} />
          <circle cx="16.5" cy="24" r="1.4" fill={p.accent} />
          <circle cx="28.5" cy="24" r="1.4" fill={p.accent} />
        </g>
      );
  }
}

/* ---------------- 4. ANCIENT EGYPTIAN CHESS ---------------- */
function renderEgyptian(type: PieceType, p: ArtisticPalette, s: object) {
  switch (type) {
    case 'p': // Sacred Pyramid
      return (
        <g>
          <path d="M9 39h27L22.5 14 9 39z" fill={p.body} {...s} />
          <path d="M22.5 14l13.5 25H22.5V14z" fill={p.bodyAlt} {...s} />
          <path d="M18.2 22h8.6L22.5 14l-4.3 8z" fill={p.accent} {...s} />
          <path d="M12.5 33h20" stroke={p.accent} strokeWidth="1.2" opacity="0.8" />
        </g>
      );
    case 'r': // Stepped Obelisk / Temple Pylon
      return (
        <g>
          <path d="M9 39h27v-3H9v3z" fill={p.bodyAlt} {...s} />
          <path d="M13 36l4-24 5.5-5 5.5 5 4 24H13z" fill={p.body} {...s} />
          <path d="M17 12h11l-5.5-5L17 12z" fill={p.accent} {...s} />
          <path d="M18.5 36v-9h8v9" fill={p.accent} {...s} />
          <path d="M19 20h7M20 16h5" stroke={p.outline} strokeWidth="1.2" />
        </g>
      );
    case 'n': // Anubis Jackal Head
      return (
        <g>
          <path d="M11 39h23l-2-4H13l-2 4z" fill={p.accent} {...s} />
          <path d="M16 35c0-6 1-11 2-16l-8-1 1-4 8-1 2-7 3 6 3-7 2 8c3 3 4 9 3 22H16z" fill={p.body} {...s} />
          <path d="M17 26h13M18 30h11" stroke={p.accent} strokeWidth="1.6" />
          <path d="M19 17h3" stroke={p.eye} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    case 'b': // Ankh Sacred Symbol
      return (
        <g>
          <path d="M11 39h23l-2-4H13l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M20 35V22h-7v-4h7a5.5 5.5 0 1 1 5 0h7v4h-7v13h-5z" fill={p.body} {...s} />
          <ellipse cx="22.5" cy="13" rx="3" ry="3.8" fill={p.accent} {...s} />
          <path d="M22.5 22v11" stroke={p.accent} strokeWidth="1.6" />
        </g>
      );
    case 'q': // Nefertiti / Isis Winged Crown Queen
      return (
        <g>
          <path d="M10 39h25l-2-4H12l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M14 35l3-15-5-11h21l-5 11 3 15H14z" fill={p.body} {...s} />
          <path d="M12.5 11h20l-2 5h-16l-2-5z" fill={p.accent} {...s} />
          <circle cx="22.5" cy="8.5" r="3" fill={p.accent} stroke={p.outline} strokeWidth="1.2" />
          <path d="M15.5 26h14M16.5 30h12" stroke={p.accent} strokeWidth="1.6" />
        </g>
      );
    case 'k': // Pharaoh Nemes Headdress & Sun Disc
      return (
        <g>
          <path d="M9 39h27l-2-4H11l-2 4z" fill={p.accent} {...s} />
          <path d="M12 35l-2-15 6-8h13l6 8-2 15H12z" fill={p.body} {...s} />
          <path d="M11 22h23M12 27h21M13 31.5h19" stroke={p.accent} strokeWidth="1.5" />
          <path d="M17.5 20h10l-1 15h-8l-1-15z" fill={p.bodyAlt} {...s} />
          <circle cx="22.5" cy="9" r="3.4" fill={p.accent} stroke={p.outline} strokeWidth="1.2" />
          <path d="M22.5 16v5" stroke={p.outline} strokeWidth="1.5" />
        </g>
      );
  }
}

/* ---------------- 5. DARK FANTASY CHESS ---------------- */
function renderDarkFantasy(type: PieceType, p: ArtisticPalette, s: object) {
  switch (type) {
    case 'p': // Hooded Acolyte
      return (
        <g>
          <path d="M12 39h21l-2-4H14l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M14 35l3-15 5.5-8 5.5 8 3 15H14z" fill={p.body} {...s} />
          <path d="M22.5 17l-3.5 6 3.5 2 3.5-2-3.5-6z" fill={p.outline} />
          <circle cx="21" cy="21" r="1" fill={p.eye} />
          <circle cx="24" cy="21" r="1" fill={p.eye} />
          <path d="M18 30h9" stroke={p.accent} strokeWidth="1.4" />
        </g>
      );
    case 'r': // Spiked Gothic Citadel
      return (
        <g>
          <path d="M9 39h27l-1-3.5H10L9 39z" fill={p.bodyAlt} {...s} />
          <path d="M13 35.5l1.5-17-3.5-5 4-4 2 4h3l2.5-6L25 13.5h3l2-4 4 4-3.5 5 1.5 17H13z" fill={p.body} {...s} />
          <path d="M19 35.5v-8l3.5-3 3.5 3v8" fill={p.accent} {...s} />
          <circle cx="22.5" cy="20" r="1.5" fill={p.eye} />
        </g>
      );
    case 'n': // Nightmare Horned Steed
      return (
        <g>
          <path d="M11 39h23l-1-3.5H12L11 39z" fill={p.bodyAlt} {...s} />
          <path d="M15 35.5c0-8 2-12 3-17l-7 1-1-4 8-4-2-5 5 3 4-4 1 6c5 3 8 9 7 24.5H15z" fill={p.body} {...s} />
          <path d="M18 17l3-1 1 2" fill={p.eye} />
          <path d="M27 12l2 5-1 5 2 4-1 9" fill="none" stroke={p.accent} strokeWidth="1.8" />
        </g>
      );
    case 'b': // Reaper Lantern Staff
      return (
        <g>
          <path d="M11 39h23l-2-4H13l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M15 35l3-16-4-3 8.5-9 8.5 9-4 3 3 16H15z" fill={p.body} {...s} />
          <path d="M22.5 13l3 5-3 5-3-5 3-5z" fill={p.accent} stroke={p.outline} strokeWidth="1.1" />
          <circle cx="22.5" cy="18" r="1.3" fill={p.eye} />
          <path d="M17.5 30h10" stroke={p.accent} strokeWidth="1.5" />
        </g>
      );
    case 'q': // Raven-Winged Sorceress
      return (
        <g>
          <path d="M10 39h25l-2-4H12l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M13 35L7 19l8 4 2.5-11 5 6 5-6 2.5 11 8-4-6 16H13z" fill={p.body} {...s} />
          <path d="M22.5 16l3.5 7-3.5 9-3.5-9 3.5-7z" fill={p.accent} {...s} />
          <circle cx="22.5" cy="12" r="2" fill={p.eye} />
        </g>
      );
    case 'k': // Dread Lich King
      return (
        <g>
          <path d="M9 39h27l-2-4H11l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M13 35l-2-14-1-10 6 5 2.5-9 4 7 4-7 2.5 9 6-5-1 10-2 14H13z" fill={p.body} {...s} />
          <path d="M17 22h11l-2 13h-7l-2-13z" fill={p.accent} {...s} />
          <circle cx="20" cy="19.5" r="1.4" fill={p.eye} />
          <circle cx="25" cy="19.5" r="1.4" fill={p.eye} />
          <path d="M22.5 6v5" stroke={p.accent} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
  }
}

/* ---------------- 6. FUTURISTIC SCI-FI CHESS ---------------- */
function renderFuturistic(type: PieceType, p: ArtisticPalette, s: object) {
  switch (type) {
    case 'p': // Scout Drone
      return (
        <g>
          <path d="M12 39h21l-2-4H14l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M16 35l3-12h7l3 12H16z" fill={p.body} {...s} />
          <rect x="16" y="13" width="13" height="9" rx="3" fill={p.body} {...s} />
          <rect x="18.5" y="16" width="8" height="3" rx="1.5" fill={p.accent} />
          <path d="M22.5 13V9" stroke={p.outline} strokeWidth="1.5" />
          <circle cx="22.5" cy="8.5" r="1.6" fill={p.eye} />
        </g>
      );
    case 'r': // Reactor Pylon
      return (
        <g>
          <path d="M10 39h25l-2-4H12l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M13 35V12h5v4h9v-4h5v23H13z" fill={p.body} {...s} />
          <rect x="18.5" y="19" width="8" height="11" rx="1" fill={p.bodyAlt} {...s} />
          <line x1="22.5" y1="20" x2="22.5" y2="29" stroke={p.accent} strokeWidth="3" />
          <line x1="15" y1="15" x2="30" y2="15" stroke={p.accent} strokeWidth="1.6" />
        </g>
      );
    case 'n': // Mecha Panther Knight
      return (
        <g>
          <path d="M11 39h23l-2-4H13l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M15 35l2-14-7-2 2-6 9-4 3-3 2 5 6 4 1 20H15z" fill={p.body} {...s} />
          <path d="M14 14l7-2 2 3-8 2-1-3z" fill={p.accent} />
          <path d="M25 14l4 18" stroke={p.accent} strokeWidth="2" />
          <circle cx="27" cy="24" r="2" fill={p.eye} />
        </g>
      );
    case 'b': // Plasma Prism Emitter
      return (
        <g>
          <path d="M11 39h23l-2-4H13l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M15 35l7.5-26L30 35H15z" fill={p.body} {...s} />
          <path d="M22.5 14l4 9-4 9-4-9 4-9z" fill={p.accent} {...s} />
          <circle cx="22.5" cy="23" r="1.8" fill={p.body} />
          <circle cx="22.5" cy="7.5" r="1.8" fill={p.eye} />
        </g>
      );
    case 'q': // Holographic Core Queen
      return (
        <g>
          <path d="M10 39h25l-2-4H12l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M13 35l-4-16 8 3 5.5-12 5.5 12 8-3-4 16H13z" fill={p.body} {...s} />
          <circle cx="22.5" cy="22" r="5" fill={p.bodyAlt} {...s} />
          <circle cx="22.5" cy="22" r="2.6" fill={p.accent} />
          <line x1="9" y1="16" x2="9" y2="12" stroke={p.accent} strokeWidth="2" />
          <line x1="36" y1="16" x2="36" y2="12" stroke={p.accent} strokeWidth="2" />
        </g>
      );
    case 'k': // Command AI Core King
      return (
        <g>
          <path d="M9 39h27l-2-4H11l-2 4z" fill={p.bodyAlt} {...s} />
          <path d="M13 35l-2-13 11.5-8L34 22l-2 13H13z" fill={p.body} {...s} />
          <path d="M14 14l8.5-4 8.5 4" fill="none" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22.5 5.5v6M19.5 8.5h6" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
          <rect x="17" y="21" width="11" height="6" rx="1.5" fill={p.accent} {...s} />
          <line x1="19" y1="24" x2="26" y2="24" stroke={p.body} strokeWidth="1.6" />
        </g>
      );
  }
}

/* ---------------- 7. CARTOON CHESS ---------------- */
function renderCartoon(type: PieceType, p: ArtisticPalette, s: object) {
  switch (type) {
    case 'p': // Cute Buddy Pawn
      return (
        <g>
          <ellipse cx="22.5" cy="37.5" rx="11" ry="2.8" fill={p.bodyAlt} {...s} />
          <path d="M14 37c0-9 4-14 8.5-14S31 28 31 37H14z" fill={p.body} {...s} />
          <circle cx="22.5" cy="17" r="7.5" fill={p.body} {...s} />
          <circle cx="20" cy="16.5" r="1.3" fill={p.eye} />
          <circle cx="25" cy="16.5" r="1.3" fill={p.eye} />
          <path d="M19.8 19.8q2.7 2.2 5.4 0" fill="none" stroke={p.eye} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M17.5 11.5c1.5-2.5 8.5-2.5 10 0" fill={p.accent} {...s} />
        </g>
      );
    case 'r': // Chunky Friendly Turret
      return (
        <g>
          <rect x="10" y="34.5" width="25" height="4.5" rx="2" fill={p.bodyAlt} {...s} />
          <rect x="13" y="16" width="19" height="19" rx="2.5" fill={p.body} {...s} />
          <path d="M10 16v-5a1.5 1.5 0 0 1 1.5-1.5h4V12h4.5V9.5h5V12h4.5V9.5h4A1.5 1.5 0 0 1 35 11v5H10z" fill={p.accent} {...s} />
          <circle cx="19" cy="23.5" r="1.4" fill={p.eye} />
          <circle cx="26" cy="23.5" r="1.4" fill={p.eye} />
          <path d="M19.5 28q3 2.3 6 0" fill="none" stroke={p.eye} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );
    case 'n': // Goofy Grinning Pony
      return (
        <g>
          <rect x="11" y="34.5" width="23" height="4.5" rx="2" fill={p.bodyAlt} {...s} />
          <path d="M15 35c0-9 3-13 5-17-4 1-9-1-9-5 0-4 5-6 9-6l2-3 2 3c6 0 11 5 11 17v11H15z" fill={p.body} {...s} />
          <path d="M23 9c4 2 7 7 7 15" fill="none" stroke={p.accent} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="18.5" cy="12.5" r="1.8" fill={p.eye} />
          <path d="M12.5 14.5h3" stroke={p.eye} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case 'b': // Playful Wizard Hat Bishop
      return (
        <g>
          <rect x="11" y="34.5" width="23" height="4.5" rx="2" fill={p.bodyAlt} {...s} />
          <path d="M15 35c0-7 3-12 7.5-12S30 28 30 35H15z" fill={p.body} {...s} />
          <path d="M11 24l11.5-17L34 24H11z" fill={p.accent} {...s} />
          <circle cx="22.5" cy="7" r="2.2" fill={p.body} {...s} />
          <circle cx="20" cy="28" r="1.3" fill={p.eye} />
          <circle cx="25" cy="28" r="1.3" fill={p.eye} />
          <path d="M20 31q2.5 1.8 5 0" fill="none" stroke={p.eye} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case 'q': // Bubbly Star Queen
      return (
        <g>
          <rect x="10" y="34.5" width="25" height="4.5" rx="2" fill={p.bodyAlt} {...s} />
          <path d="M14 35l-2-13h21l-2 13H14z" fill={p.body} {...s} />
          <path d="M10 22l-1-10 7 4 6.5-8 6.5 8 7-4-1 10H10z" fill={p.accent} {...s} />
          <circle cx="19" cy="27" r="1.4" fill={p.eye} />
          <circle cx="26" cy="27" r="1.4" fill={p.eye} />
          <path d="M19.5 30.5q3 2.2 6 0" fill="none" stroke={p.eye} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="22.5" cy="7.5" r="2.2" fill={p.body} {...s} />
        </g>
      );
    case 'k': // Cheerful Big-Crown King
      return (
        <g>
          <rect x="9.5" y="34.5" width="26" height="4.5" rx="2" fill={p.bodyAlt} {...s} />
          <rect x="13" y="19" width="19" height="16" rx="5" fill={p.body} {...s} />
          <path d="M11 20l1-10 6 4 4.5-6 4.5 6 6-4 1 10H11z" fill={p.accent} {...s} />
          <path d="M22.5 4.5v5M20 7h5" stroke={p.outline} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="19" cy="25.5" r="1.5" fill={p.eye} />
          <circle cx="26" cy="25.5" r="1.5" fill={p.eye} />
          <path d="M18.5 29.5q4 3 8 0" fill="none" stroke={p.eye} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
  }
}
