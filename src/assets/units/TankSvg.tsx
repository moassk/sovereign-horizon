import type {
  TankArmor,
  TankCamo,
  TankCannon,
  TankDesignConfig,
  TankHull,
  TankTurret,
} from '../../data/profiles/extendedTypes';

interface Palette {
  base: string;
  dark: string;
  light: string;
  accent: string;
  camo1: string;
  camo2: string;
  track: string;
  wheel: string;
  barrel: string;
}

export const TANK_PALETTES: Record<TankCamo, Palette> = {
  desert: {
    base: '#c9a976',
    dark: '#9b7c4d',
    light: '#dec397',
    accent: '#785e37',
    camo1: '#b48d57',
    camo2: '#e2cba5',
    track: '#2b2621',
    wheel: '#69573e',
    barrel: '#9e8154',
  },
  olive: {
    base: '#5c6e46',
    dark: '#3d4c2d',
    light: '#778a5d',
    accent: '#2c3721',
    camo1: '#485936',
    camo2: '#6e7f54',
    track: '#1f241d',
    wheel: '#3f4b32',
    barrel: '#4c5c3a',
  },
  natoGrey: {
    base: '#64748b',
    dark: '#475569',
    light: '#94a3b8',
    accent: '#334155',
    camo1: '#4f5f75',
    camo2: '#7c8da3',
    track: '#1e293b',
    wheel: '#475569',
    barrel: '#526278',
  },
  urban: {
    base: '#717882',
    dark: '#4a5059',
    light: '#a4abb5',
    accent: '#2d323a',
    camo1: '#59606b',
    camo2: '#b6bcc4',
    track: '#1c2026',
    wheel: '#434952',
    barrel: '#565d67',
  },
  darkSand: {
    base: '#a9895b',
    dark: '#755a36',
    light: '#c7aa7e',
    accent: '#543f24',
    camo1: '#8b6d43',
    camo2: '#c1a272',
    track: '#251e18',
    wheel: '#59452b',
    barrel: '#84683f',
  },
};

export interface TankSvgProps {
  config?: Partial<TankDesignConfig>;
  camo?: TankCamo;
  hull?: TankHull;
  turret?: TankTurret;
  cannon?: TankCannon;
  armor?: TankArmor;
  className?: string;
  showLabel?: boolean;
}

export function TankSvg({
  config,
  camo,
  hull,
  turret,
  cannon,
  armor,
  className = 'w-full h-auto',
  showLabel = false,
}: TankSvgProps) {
  const activeCamo: TankCamo = camo ?? config?.camo ?? 'desert';
  const activeHull: TankHull = hull ?? config?.hull ?? 'standard';
  const activeTurret: TankTurret = turret ?? config?.turret ?? 'western';
  const activeCannon: TankCannon = cannon ?? config?.cannon ?? '120mm';
  const activeArmor: TankArmor = armor ?? config?.armor ?? 'none';

  const p = TANK_PALETTES[activeCamo];

  const wheelCount = activeHull === 'light' ? 5 : activeHull === 'heavy' ? 7 : 6;
  const trackLeft = activeHull === 'light' ? 58 : activeHull === 'heavy' ? 38 : 48;
  const trackRight = activeHull === 'light' ? 242 : activeHull === 'heavy' ? 268 : 256;
  const trackSpan = trackRight - trackLeft;
  const wheelSpacing = (trackSpan - 44) / Math.max(1, wheelCount - 1);
  const wheels = Array.from({ length: wheelCount }, (_, i) => trackLeft + 22 + i * wheelSpacing);

  return (
    <svg
      viewBox="0 0 360 160"
      className={className}
      role="img"
      aria-label={config?.nameAr ?? 'دبابة قتال رئيسية'}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`hullGrad-${activeCamo}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.light} />
          <stop offset="55%" stopColor={p.base} />
          <stop offset="100%" stopColor={p.dark} />
        </linearGradient>
        <linearGradient id={`turretGrad-${activeCamo}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.light} />
          <stop offset="50%" stopColor={p.base} />
          <stop offset="100%" stopColor={p.dark} />
        </linearGradient>
        <linearGradient id={`groundShadow`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#020617" stopOpacity="0" />
          <stop offset="20%" stopColor="#020617" stopOpacity="0.65" />
          <stop offset="80%" stopColor="#020617" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Subtle tactical ground shadow & grid line */}
      <ellipse cx="156" cy="144" rx="126" ry="8" fill="url(#groundShadow)" />
      <line x1="14" y1="146" x2="346" y2="146" stroke="#334155" strokeOpacity="0.35" strokeWidth="1" />

      {/* ==================== LAYER 3: CANNON (behind turret mantlet) ==================== */}
      <g id="tank-cannon">
        {activeCannon === '105mm' && (
          <g>
            <rect x="206" y="56" width="104" height="6.5" rx="2" fill={p.barrel} stroke={p.accent} strokeWidth="1.2" />
            {/* Bore evacuator */}
            <rect x="242" y="54" width="24" height="10.5" rx="3" fill={p.dark} stroke={p.accent} strokeWidth="1.2" />
            <rect x="306" y="55" width="7" height="8.5" rx="1" fill={p.accent} />
          </g>
        )}

        {activeCannon === '120mm' && (
          <g>
            <rect x="206" y="54.5" width="124" height="8" rx="2" fill={p.barrel} stroke={p.accent} strokeWidth="1.2" />
            {/* Thermal sleeve ribs */}
            <rect x="246" y="52.5" width="28" height="12" rx="3" fill={p.dark} stroke={p.accent} strokeWidth="1.2" />
            <line x1="286" y1="54.5" x2="286" y2="62.5" stroke={p.light} strokeWidth="1.2" />
            <line x1="306" y1="54.5" x2="306" y2="62.5" stroke={p.light} strokeWidth="1.2" />
            {/* Muzzle reference sensor */}
            <rect x="325" y="50.5" width="4" height="5" fill={p.accent} />
            <rect x="327" y="53.5" width="6" height="10" rx="1" fill={p.accent} />
          </g>
        )}

        {activeCannon === '125mm_auto' && (
          <g>
            <rect x="202" y="54" width="130" height="8.5" rx="2" fill={p.barrel} stroke={p.accent} strokeWidth="1.3" />
            {/* Heavy fume extractor + autoloader recoil shroud */}
            <rect x="204" y="52" width="22" height="12.5" rx="2" fill={p.dark} stroke={p.accent} strokeWidth="1.2" />
            <rect x="255" y="52" width="32" height="12.5" rx="4" fill={p.dark} stroke={p.accent} strokeWidth="1.2" />
            <rect x="327" y="52.5" width="8" height="11.5" rx="1" fill={p.accent} />
          </g>
        )}

        {activeCannon === '130mm_rail' && (
          <g>
            {/* Armored electromagnetic shroud */}
            <polygon
              points="204,51 334,53 344,57 344,61 334,64 204,66"
              fill={p.dark}
              stroke={p.accent}
              strokeWidth="1.4"
            />
            <rect x="218" y="56.5" width="116" height="4.5" rx="1" fill="#0f172a" />
            {/* Glowing railgun capacitor accents */}
            <rect x="228" y="57.5" width="16" height="2.4" rx="1" fill="#38bdf8" />
            <rect x="256" y="57.5" width="16" height="2.4" rx="1" fill="#38bdf8" />
            <rect x="284" y="57.5" width="16" height="2.4" rx="1" fill="#38bdf8" />
            <rect x="312" y="57.5" width="14" height="2.4" rx="1" fill="#22d3ee" />
            <rect x="340" y="54" width="7" height="9.5" rx="1" fill="#0284c7" />
          </g>
        )}
      </g>

      {/* ==================== LAYER 1: HULL & SUSPENSION ==================== */}
      <g id="tank-hull">
        {/* Track loop */}
        <path
          d={`M ${trackLeft + 10} 108 L ${trackRight - 10} 108 Q ${trackRight + 8} 112 ${trackRight + 2} 126 L ${trackRight - 14} 140 L ${trackLeft + 14} 140 L ${trackLeft - 2} 126 Q ${trackLeft - 8} 112 ${trackLeft + 10} 108 Z`}
          fill={p.track}
          stroke="#0f172a"
          strokeWidth="2.5"
        />

        {/* Road wheels + drive sprocket + idler */}
        <circle cx={trackLeft + 7} cy="119" r="9" fill={p.wheel} stroke="#0f172a" strokeWidth="2" />
        <circle cx={trackLeft + 7} cy="119" r="3.5" fill={p.accent} />
        <circle cx={trackRight - 7} cy="119" r="9.5" fill={p.wheel} stroke="#0f172a" strokeWidth="2" />
        <circle cx={trackRight - 7} cy="119" r="4" fill={p.accent} />

        {wheels.map((cx, idx) => (
          <g key={idx}>
            <circle cx={cx} cy="128" r="10.5" fill="#18181b" stroke="#0f172a" strokeWidth="1.5" />
            <circle cx={cx} cy="128" r="7.5" fill={p.wheel} stroke={p.accent} strokeWidth="1.2" />
            <circle cx={cx} cy="128" r="2.8" fill={p.light} />
          </g>
        ))}

        {/* Main Hull Body */}
        {activeHull === 'light' && (
          <g>
            <polygon
              points="52,108 62,88 228,88 258,100 250,112 50,112"
              fill={`url(#hullGrad-${activeCamo})`}
              stroke={p.accent}
              strokeWidth="1.6"
            />
            <polygon points="82,92 145,92 132,107 74,107" fill={p.camo1} opacity="0.45" />
            {/* Light mudguard skirt */}
            <rect x="54" y="106" width="192" height="9" rx="2" fill={p.dark} stroke={p.accent} strokeWidth="1.2" />
          </g>
        )}

        {activeHull === 'standard' && (
          <g>
            <polygon
              points="42,108 50,86 234,86 270,99 262,114 40,114"
              fill={`url(#hullGrad-${activeCamo})`}
              stroke={p.accent}
              strokeWidth="1.7"
            />
            <polygon points="75,89 148,89 135,109 68,109" fill={p.camo1} opacity="0.45" />
            <polygon points="182,89 236,89 246,105 190,105" fill={p.camo2} opacity="0.35" />
            {/* Standard armored side skirts */}
            <rect x="44" y="105" width="216" height="14" rx="2" fill={p.base} stroke={p.accent} strokeWidth="1.4" />
            {[74, 108, 142, 176, 210, 240].map((x) => (
              <line key={x} x1={x} y1="105" x2={x} y2="119" stroke={p.accent} strokeWidth="1.2" />
            ))}
          </g>
        )}

        {activeHull === 'heavy' && (
          <g>
            <polygon
              points="32,108 42,84 242,84 282,98 274,116 30,116"
              fill={`url(#hullGrad-${activeCamo})`}
              stroke={p.accent}
              strokeWidth="1.8"
            />
            <polygon points="62,86 144,86 128,110 54,110" fill={p.camo1} opacity="0.5" />
            <polygon points="182,86 248,86 260,106 192,106" fill={p.camo2} opacity="0.4" />
            {/* Heavy composite thick side skirts + front dozer/composite cheek */}
            <rect x="34" y="103" width="238" height="19" rx="2" fill={p.base} stroke={p.accent} strokeWidth="1.6" />
            <rect x="36" y="117" width="234" height="4.5" fill={p.dark} />
            {[68, 102, 136, 170, 204, 238].map((x) => (
              <line key={x} x1={x} y1="103" x2={x} y2="122" stroke={p.accent} strokeWidth="1.4" />
            ))}
            {/* Heavy front glacis composite plate */}
            <polygon points="244,86 284,99 278,108 242,95" fill={p.dark} stroke={p.accent} strokeWidth="1.3" />
          </g>
        )}

        {/* Engine louver & headlight */}
        <rect x="58" y="88" width="32" height="5" rx="1" fill={p.accent} opacity="0.7" />
        <circle cx={activeHull === 'heavy' ? 274 : activeHull === 'light' ? 250 : 262} cy="99" r="2.8" fill="#fef08a" />
      </g>

      {/* ==================== LAYER 2: TURRET ==================== */}
      <g id="tank-turret">
        {activeTurret === 'eastern' && (
          <g>
            {/* Low cast rounded T-72/T-90 dome */}
            <path
              d="M 102 86 Q 108 52 152 50 L 188 50 Q 216 54 222 86 Z"
              fill={`url(#turretGrad-${activeCamo})`}
              stroke={p.accent}
              strokeWidth="1.7"
            />
            <path d="M 122 54 Q 152 50 176 55 L 166 84 L 116 84 Z" fill={p.camo1} opacity="0.45" />
            {/* Commander cupola & IR searchlight */}
            <rect x="134" y="42" width="22" height="8" rx="3" fill={p.dark} stroke={p.accent} strokeWidth="1.2" />
            <rect x="166" y="44" width="12" height="6" rx="1" fill={p.accent} />
            {/* Smoke grenade dischargers */}
            <line x1="196" y1="62" x2="205" y2="55" stroke={p.accent} strokeWidth="2.5" strokeLinecap="round" />
            <line x1="201" y1="66" x2="210" y2="59" stroke={p.accent} strokeWidth="2.5" strokeLinecap="round" />
            {/* Whip antenna */}
            <line x1="112" y1="60" x2="98" y2="20" stroke="#94a3b8" strokeWidth="1.3" />
          </g>
        )}

        {activeTurret === 'western' && (
          <g>
            {/* Angular Abrams / Leclerc wedge composite turret + bustle rack */}
            <polygon
              points="86,84 94,50 186,47 232,62 220,86 90,86"
              fill={`url(#turretGrad-${activeCamo})`}
              stroke={p.accent}
              strokeWidth="1.7"
            />
            <polygon points="118,50 172,49 162,84 110,84" fill={p.camo1} opacity="0.45" />
            <polygon points="184,48 228,62 218,84 176,84" fill={p.camo2} opacity="0.3" />
            {/* Rear bustle stowage rack */}
            <rect x="74" y="56" width="16" height="18" rx="1.5" fill="none" stroke={p.accent} strokeWidth="1.5" />
            <line x1="74" y1="65" x2="90" y2="65" stroke={p.accent} strokeWidth="1.2" />
            {/* CITV & optics */}
            <rect x="148" y="39" width="16" height="9" rx="1.5" fill={p.dark} stroke={p.accent} strokeWidth="1.2" />
            <rect x="159" y="41" width="4" height="4.5" fill="#38bdf8" />
            <rect x="172" y="42" width="14" height="6" rx="1" fill={p.accent} />
            {/* Dual whip antennas */}
            <line x1="98" y1="50" x2="88" y2="16" stroke="#94a3b8" strokeWidth="1.2" />
            <line x1="106" y1="50" x2="100" y2="22" stroke="#94a3b8" strokeWidth="1.1" />
          </g>
        )}

        {activeTurret === 'stealth' && (
          <g>
            {/* Faceted unmanned low-observable turret */}
            <polygon
              points="92,85 110,51 178,45 236,58 228,74 214,85"
              fill={`url(#turretGrad-${activeCamo})`}
              stroke={p.accent}
              strokeWidth="1.7"
            />
            {/* Faceted radar-deflecting ridge */}
            <polygon points="110,51 178,45 236,58 176,63 102,68" fill={p.light} opacity="0.4" />
            <polyline points="96,72 176,63 232,62" fill="none" stroke={p.accent} strokeWidth="1.3" />
            {/* Electro-optical sensor mast + RWS */}
            <rect x="148" y="35" width="14" height="12" rx="1.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.2" />
            <circle cx="158" cy="40" r="2.2" fill="#22d3ee" />
            <rect x="122" y="42" width="18" height="6" rx="1" fill={p.dark} stroke={p.accent} strokeWidth="1" />
            <line x1="106" y1="52" x2="96" y2="24" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.8" />
          </g>
        )}
      </g>

      {/* ==================== LAYER 4: ARMOR / PROTECTION ==================== */}
      <g id="tank-armor">
        {activeArmor === 'era_bricks' && (
          <g>
            {/* ERA bricks on hull side skirts */}
            {[64, 88, 112, 136, 160, 184, 208].map((x) => (
              <rect
                key={`h-${x}`}
                x={x}
                y="104"
                width="20"
                height="11"
                rx="1.5"
                fill={p.dark}
                stroke={p.light}
                strokeWidth="1"
              />
            ))}
            {/* Angled turret cheek ERA blocks */}
            <polygon points="184,54 202,57 199,69 181,66" fill={p.dark} stroke={p.light} strokeWidth="1.1" />
            <polygon points="204,58 222,62 219,74 201,70" fill={p.dark} stroke={p.light} strokeWidth="1.1" />
            <polygon points="180,68 198,71 196,82 178,79" fill={p.dark} stroke={p.light} strokeWidth="1.1" />
          </g>
        )}

        {activeArmor === 'slat_cage' && (
          <g stroke="#cbd5e1" strokeWidth="1.4" opacity="0.9">
            {/* Rear hull slat cage */}
            <rect x="26" y="84" width="24" height="28" fill="none" />
            <line x1="26" y1="90" x2="50" y2="90" />
            <line x1="26" y1="96" x2="50" y2="96" />
            <line x1="26" y1="102" x2="50" y2="102" />
            <line x1="26" y1="108" x2="50" y2="108" />
            {/* Anti-drone roof cope cage over turret */}
            <line x1="102" y1="31" x2="212" y2="31" strokeWidth="1.8" />
            <line x1="108" y1="31" x2="108" y2="52" />
            <line x1="156" y1="31" x2="156" y2="48" />
            <line x1="204" y1="31" x2="204" y2="56" />
            {/* Side slat bars on turret rear */}
            <rect x="66" y="52" width="24" height="26" fill="none" />
            <line x1="66" y1="58" x2="90" y2="58" />
            <line x1="66" y1="65" x2="90" y2="65" />
            <line x1="66" y1="72" x2="90" y2="72" />
          </g>
        )}

        {activeArmor === 'aps_radar' && (
          <g>
            {/* Trophy / Arena phased-array radar panels on turret */}
            <polygon points="178,56 194,58 192,72 176,70" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.4" />
            <polygon points="104,58 118,56 120,70 106,72" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.4" />
            {/* Active hard-kill interceptor launchers */}
            <g stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round">
              <line x1="138" y1="52" x2="128" y2="41" />
              <line x1="145" y1="52" x2="137" y2="40" />
              <line x1="194" y1="53" x2="204" y2="42" />
              <line x1="200" y1="55" x2="211" y2="45" />
            </g>
            {/* Subtle radar emission arc */}
            <path d="M 206 46 Q 222 52 218 68" fill="none" stroke="#22d3ee" strokeWidth="1.2" strokeDasharray="3 2" />
          </g>
        )}
      </g>

      {showLabel && config?.nameAr && (
        <text
          x="180"
          y="156"
          textAnchor="middle"
          fill="#cbd5e1"
          fontSize="10"
          fontWeight="700"
          fontFamily="Cairo, sans-serif"
        >
          {config.nameAr}
        </text>
      )}
    </svg>
  );
}

export interface TankMapIconProps {
  color?: string;
  size?: number;
  className?: string;
}

/** Crisp lightweight SVG tank icon for active war drawers, badges, and map unit markers. */
export function TankMapIcon({ color = '#38bdf8', size = 18, className = '' }: TankMapIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M14 9H22V11H14V9Z" fill={color} />
      <path d="M6 8.5L8 6.5H14.5L16.5 9.5V12H5.5L6 8.5Z" fill={color} />
      <rect x="2.5" y="12.5" width="17.5" height="5" rx="2.5" stroke={color} strokeWidth="1.7" fill="#0f172a" />
      <circle cx="6" cy="15" r="1.1" fill={color} />
      <circle cx="9.5" cy="15" r="1.1" fill={color} />
      <circle cx="13" cy="15" r="1.1" fill={color} />
      <circle cx="16.5" cy="15" r="1.1" fill={color} />
    </svg>
  );
}
