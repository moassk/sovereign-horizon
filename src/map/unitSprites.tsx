import { useEffect, useState } from 'react';
import { countryIdNameAr } from '../i18n/ar';
import type { BattalionType, DivisionTemplate } from '../sim-core';

export type TechEraYear = 2000 | 2008 | 2016 | 2026;

/** Maps defense/tech tier (L0–L3) to era-evolving visual asset year. */
export function getTechEraYear(level: number): TechEraYear {
  if (level >= 3) return 2026;
  if (level === 2) return 2016;
  if (level === 1) return 2008;
  return 2000;
}

const NATO_TUR_GENERAL_IDS = new Set([
  'TUR', 'GBR', 'FRA', 'DEU', 'ITA', 'ESP', 'POL', 'NLD', 'BEL', 'GRC', 'NOR', 'DNK', 'CAN', 'PRT', 'CZE', 'ROU', 'HUN',
]);

/** Maps a military officer to one of the sliced offline WebP portraits (including major powers). */
export function getGeneralPortraitSrc(
  isFieldMarshal: boolean,
  generalId: number,
  traits: readonly string[] = [],
  countryId?: string,
): string {
  if (countryId) {
    const cid = countryId.toUpperCase();
    if (cid === 'USA') return '/assets/generals/gen_usa.webp';
    if (cid === 'RUS') return '/assets/generals/gen_rus.webp';
    if (cid === 'CHN') return '/assets/generals/gen_chn.webp';
    if (NATO_TUR_GENERAL_IDS.has(cid)) return '/assets/generals/gen_tur.webp';
  }
  if (isFieldMarshal) return '/assets/generals/gen_marshal.webp';
  if (traits.includes('logisticsWizard')) {
    return '/assets/generals/gen_logistics.webp';
  }
  if (traits.includes('armorExpert')) {
    return '/assets/generals/gen_armor.webp';
  }
  if (traits.includes('desertFox')) {
    return '/assets/generals/gen_desert.webp';
  }
  const slot = Math.abs(generalId) % 3;
  if (slot === 0) return '/assets/generals/gen_logistics.webp';
  if (slot === 1) return '/assets/generals/gen_armor.webp';
  return '/assets/generals/gen_desert.webp';
}

interface UnitSpriteProps {
  src: string;
  alt: string;
  className?: string;
  fallback: React.ReactNode;
}

/**
 * Asset-ready offline sprite loader: renders `/assets/...webp` when present
 * and seamlessly falls back to a crisp inline SVG with zero broken-image icons.
 */
export function UnitSprite({ src, alt, className = 'h-6 w-6 object-contain', fallback }: UnitSpriteProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

/** Top-down military warship (destroyer/cruiser) SVG fallback. */
export function WarshipSvg({ className = 'h-6 w-8', color = '#94a3b8' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 48 20" className={className} aria-hidden="true">
      {/* Wake */}
      <path d="M2 10 L10 5 L10 15 Z" fill="#7dd3fc" fillOpacity="0.25" />
      {/* Hull */}
      <path
        d="M6 7 L34 6 L45 10 L34 14 L6 13 Z"
        fill="#1e293b"
        stroke={color}
        strokeWidth="1.2"
      />
      {/* Superstructure */}
      <rect x="14" y="8" width="12" height="4" rx="0.8" fill="#475569" stroke="#cbd5e1" strokeWidth="0.6" />
      <rect x="18" y="8.8" width="4" height="2.4" fill="#0f172a" />
      {/* Turret */}
      <circle cx="31" cy="10" r="1.8" fill="#64748b" stroke="#e2e8f0" strokeWidth="0.5" />
      <line x1="32.5" y1="10" x2="38" y2="10" stroke="#e2e8f0" strokeWidth="1" />
      {/* Helipad */}
      <circle cx="10" cy="10" r="2.2" fill="#0f172a" stroke="#facc15" strokeWidth="0.5" strokeDasharray="1.5 1" />
    </svg>
  );
}

/** Top-down military amphibious transport ship SVG fallback. */
export function TransportShipSvg({ className = 'h-6 w-8', color = '#64748b' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 48 22" className={className} aria-hidden="true">
      <path d="M5 5 L36 5 L44 11 L36 17 L5 17 Z" fill="#334155" stroke={color} strokeWidth="1.2" />
      {/* Flat cargo/vehicle deck */}
      <rect x="8" y="7" width="22" height="8" rx="0.8" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.6" />
      <line x1="12" y1="11" x2="26" y2="11" stroke="#cbd5e1" strokeWidth="0.6" strokeDasharray="2 1.5" />
      {/* Bridge */}
      <rect x="30" y="7.5" width="4.5" height="7" rx="0.6" fill="#475569" stroke="#e2e8f0" strokeWidth="0.6" />
      {/* Ramp */}
      <rect x="42" y="9" width="2.5" height="4" fill="#94a3b8" />
    </svg>
  );
}

/** Top-down commercial oil tanker SVG fallback (distinct amber/rust hull). */
export function OilTankerSvg({ className = 'h-5 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 20" className={className} aria-hidden="true">
      <path
        d="M4 6 L37 5.5 L45 10 L37 14.5 L4 14 Z"
        fill="#7c2d12"
        stroke="#fb923c"
        strokeWidth="1.1"
      />
      <rect x="11" y="7.2" width="24" height="5.6" rx="0.6" fill="#9a3412" />
      {/* Deck pipelines */}
      <line x1="12" y1="9" x2="34" y2="9" stroke="#fed7aa" strokeWidth="0.7" />
      <line x1="12" y1="11" x2="34" y2="11" stroke="#fed7aa" strokeWidth="0.7" />
      {/* Rear bridge */}
      <rect x="6" y="7.2" width="4" height="5.6" rx="0.5" fill="#f8fafc" />
    </svg>
  );
}

/** Top-down commercial container ship SVG fallback (distinct colorful cargo deck). */
export function ContainerShipSvg({ className = 'h-5 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 20" className={className} aria-hidden="true">
      <path
        d="M4 6 L38 5.5 L45 10 L38 14.5 L4 14 Z"
        fill="#0f766e"
        stroke="#5eead4"
        strokeWidth="1.1"
      />
      {/* Containers */}
      <rect x="12" y="7" width="6" height="2.6" fill="#f59e0b" />
      <rect x="19" y="7" width="6" height="2.6" fill="#38bdf8" />
      <rect x="26" y="7" width="6" height="2.6" fill="#ef4444" />
      <rect x="12" y="10.4" width="6" height="2.6" fill="#22c55e" />
      <rect x="19" y="10.4" width="6" height="2.6" fill="#f97316" />
      <rect x="26" y="10.4" width="6" height="2.6" fill="#e2e8f0" />
      {/* Rear bridge */}
      <rect x="6" y="7.2" width="4" height="5.6" rx="0.5" fill="#f8fafc" />
    </svg>
  );
}

/** Top-down fighter jet SVG fallback. */
export function FighterJetSvg({ className = 'h-5 w-5', color = '#7dd3fc' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2 L13.8 8.5 L21 14 L21 15.8 L13.8 13.5 L13.2 18.5 L16.5 21 L16.5 22 L12 20.6 L7.5 22 L7.5 21 L10.8 18.5 L10.2 13.5 L3 15.8 L3 14 L10.2 8.5 Z"
        fill={color}
        stroke="#0f172a"
        strokeWidth="0.9"
      />
    </svg>
  );
}

/** Top-down CAS ground-attack bomber SVG fallback. */
export function CasBomberSvg({ className = 'h-5 w-5', color = '#fbbf24' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.5 L13.6 7.5 L21.5 10.5 L21.5 12.8 L13.6 11.8 L13.2 17.5 L17 19.8 L17 21.2 L12 19.8 L7 21.2 L7 19.8 L10.8 17.5 L10.4 11.8 L2.5 12.8 L2.5 10.5 L10.4 7.5 Z"
        fill={color}
        stroke="#0f172a"
        strokeWidth="0.9"
      />
      <circle cx="8" cy="11.2" r="1.2" fill="#0f172a" />
      <circle cx="16" cy="11.2" r="1.2" fill="#0f172a" />
    </svg>
  );
}

/** Military officer portrait SVG fallback. */
export function OfficerPortraitSvg({ isMarshal = false }: { isMarshal?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full bg-slate-900" aria-hidden="true">
      <rect width="40" height="40" fill={isMarshal ? '#1e293b' : '#0f172a'} />
      {/* Uniform shoulders */}
      <path d="M5 40 C5 29, 13 26, 20 26 C27 26, 35 29, 35 40 Z" fill={isMarshal ? '#3f4a36' : '#334155'} />
      {/* Epaulettes */}
      <rect x="8" y="27.5" width="7" height="2.4" rx="1" fill={isMarshal ? '#fbbf24' : '#94a3b8'} />
      <rect x="25" y="27.5" width="7" height="2.4" rx="1" fill={isMarshal ? '#fbbf24' : '#94a3b8'} />
      {/* Head */}
      <circle cx="20" cy="17.5" r="6.8" fill="#cbd5e1" />
      {/* Officer cap */}
      <path d="M12 14.5 Q20 7.5 28 14.5 Z" fill={isMarshal ? '#4d5d3e' : '#1e293b'} stroke={isMarshal ? '#facc15' : '#64748b'} strokeWidth="0.8" />
      <rect x="13" y="13.8" width="14" height="2" rx="0.5" fill="#0f172a" />
      <circle cx="20" cy="11.8" r="1.2" fill={isMarshal ? '#fbbf24' : '#e2e8f0'} />
    </svg>
  );
}

const EASTERN_ARMOR_IDS = new Set([
  'RUS', 'CHN', 'SYR', 'IRQ', 'IRN', 'BLR', 'KAZ', 'PRK', 'VNM', 'CUB',
  'DZA', 'UZB', 'KGZ', 'TJK', 'TKM', 'ARM', 'SRB', 'UKR', 'AZE', 'YEM',
  'SDN', 'LBY', 'ETH', 'AGO', 'MMR',
]);

/** Nations with their own paint scheme (scripts/build-unit-liveries.py); the rest use the stock sprites. */
export const LIVERY_IDS: ReadonlySet<string> = new Set([
  'SAU', 'ARE', 'IRQ', 'EGY', 'IRN', 'TUR', 'RUS', 'CHN', 'USA',
]);

function groundSpriteName(kind: BattalionType, countryId: string): string {
  if (kind === 'artillery') return 'artillery';
  if (kind === 'armor') return EASTERN_ARMOR_IDS.has(countryId) ? 'tank_eastern' : 'tank_western';
  if (kind === 'mountaineer' || kind === 'marine' || kind === 'paratrooper') return 'special_forces';
  return 'infantry';
}

/** Maps a ground division icon kind and country ID to its 2.5D transparent WebP sprite. */
export function getGroundUnitSpriteSrc(kind: BattalionType, countryId?: string): string {
  const nation = (countryId ?? '').toUpperCase();
  const name = groundSpriteName(kind, nation);
  return LIVERY_IDS.has(nation) ? `/assets/units/liveries/${name}_${nation}.webp` : `/assets/units/${name}.webp`;
}

export function getDivisionIconKind(template?: DivisionTemplate): BattalionType {
  if (!template || template.battalions.length === 0) return 'infantry';
  if (template.battalions.includes('paratrooper')) return 'paratrooper';
  if (template.battalions.includes('marine')) return 'marine';
  if (template.battalions.includes('mountaineer')) return 'mountaineer';
  if (template.battalions.includes('armor')) return 'armor';
  // One gun battalion in an infantry division does not make it an artillery division.
  const guns = template.battalions.filter((b) => b === 'artillery').length;
  if (guns * 2 >= template.battalions.length) return 'artillery';
  return 'infantry';
}

/** Semantic accent class for each battalion/division icon kind (simple blue icons inside unit cards). */
export const DIVISION_ICON_TONE: Record<BattalionType, string> = {
  infantry: 'text-sky-400',
  armor: 'text-sky-400',
  artillery: 'text-sky-400',
  mountaineer: 'text-sky-300',
  marine: 'text-sky-300',
  paratrooper: 'text-sky-300',
};

/**
 * Compact 100% offline micro-flag SVG for HOI4-style unit counters.
 * Renders recognizable tricolors/patterns for core powers and regional states,
 * falling back to a short Arabic name on a national colour edge.
 */
export function CountryMiniFlag({
  countryId,
  fallbackColor = '#64748b',
  className = 'h-3 w-[18px] shrink-0 rounded-[1.5px] ring-1 ring-black/50',
}: {
  countryId?: string;
  fallbackColor?: string;
  className?: string;
}) {
  const cid = (countryId ?? '').toUpperCase();

  switch (cid) {
    case 'SAU':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#006C35" />
          <rect x="4" y="4" width="10" height="1.5" rx="0.4" fill="#f8fafc" />
          <line x1="4.5" y1="8.2" x2="13.5" y2="8.2" stroke="#f8fafc" strokeWidth="1" strokeLinecap="round" />
        </svg>
      );
    case 'ETH':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#078930" />
          <rect y="4" width="18" height="4" fill="#FCDD09" />
          <rect y="8" width="18" height="4" fill="#DA121A" />
          <circle cx="9" cy="6" r="2.9" fill="#0F47AF" />
          <path d="M9 3.9l.6 1.5h1.5l-1.2 1 .5 1.5L9 7l-1.4.9.5-1.5-1.2-1h1.5Z" fill="#FCDD09" />
        </svg>
      );
    case 'ERI':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="6" fill="#12AD2B" />
          <rect y="6" width="18" height="6" fill="#4189DD" />
          <path d="M0 0 L18 6 L0 12 Z" fill="#EA0437" />
          <circle cx="5" cy="6" r="1.7" fill="none" stroke="#FFC726" strokeWidth="0.7" />
        </svg>
      );
    case 'LBN':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#EE161F" />
          <rect y="3" width="18" height="6" fill="#f8fafc" />
          <path d="M9 3.4 L11.6 7.8 H9.5 V8.7 H8.5 V7.8 H6.4 Z" fill="#00A850" />
        </svg>
      );
    case 'GEO':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#f8fafc" />
          <path d="M7.8 0h2.4v12H7.8ZM0 4.8h18v2.4H0Z" fill="#E8112D" />
          <path d="M3.5 1.5h.8v1h1v.8h-1v1h-.8v-1h-1v-.8h1ZM13.5 1.5h.8v1h1v.8h-1v1h-.8v-1h-1v-.8h1ZM3.5 8h.8v1h1v.8h-1v1h-.8v-1h-1V9h1ZM13.5 8h.8v1h1v.8h-1v1h-.8v-1h-1V9h1Z" fill="#E8112D" />
        </svg>
      );
    case 'PSE':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#111827" />
          <rect y="4" width="18" height="4" fill="#f8fafc" />
          <rect y="8" width="18" height="4" fill="#007A3D" />
          <path d="M0 0 L6.5 6 L0 12 Z" fill="#CE1126" />
        </svg>
      );
    case 'USA':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#B22234" />
          <rect y="2" width="18" height="1.8" fill="#f8fafc" />
          <rect y="5.6" width="18" height="1.8" fill="#f8fafc" />
          <rect y="9.2" width="18" height="1.8" fill="#f8fafc" />
          <rect width="8" height="6.8" fill="#3C3B6E" />
          <circle cx="2.5" cy="2.2" r="0.6" fill="#f8fafc" />
          <circle cx="5.5" cy="2.2" r="0.6" fill="#f8fafc" />
          <circle cx="4" cy="4.4" r="0.6" fill="#f8fafc" />
        </svg>
      );
    case 'CHN':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#DE2910" />
          <circle cx="4.5" cy="4.2" r="1.8" fill="#FFDE00" />
          <circle cx="7.8" cy="2.5" r="0.55" fill="#FFDE00" />
          <circle cx="8.6" cy="4.4" r="0.55" fill="#FFDE00" />
        </svg>
      );
    case 'RUS':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#f8fafc" />
          <rect y="4" width="18" height="4" fill="#0039A6" />
          <rect y="8" width="18" height="4" fill="#D52B1E" />
        </svg>
      );
    case 'TUR':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#E30A17" />
          <circle cx="7.2" cy="6" r="2.7" fill="#f8fafc" />
          <circle cx="8.1" cy="6" r="2.1" fill="#E30A17" />
          <circle cx="11.4" cy="6" r="0.9" fill="#f8fafc" />
        </svg>
      );
    case 'EGY':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#CE1126" />
          <rect y="4" width="18" height="4" fill="#f8fafc" />
          <rect y="8" width="18" height="4" fill="#111111" />
          <circle cx="9" cy="6" r="1" fill="#C09300" />
        </svg>
      );
    case 'IRQ':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#CE1126" />
          <rect y="4" width="18" height="4" fill="#f8fafc" />
          <rect y="8" width="18" height="4" fill="#111111" />
          <rect x="6" y="5.4" width="6" height="1.2" rx="0.3" fill="#007A3D" />
        </svg>
      );
    case 'IRN':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#239F40" />
          <rect y="4" width="18" height="4" fill="#f8fafc" />
          <rect y="8" width="18" height="4" fill="#DA0000" />
          <circle cx="9" cy="6" r="1" fill="#DA0000" />
        </svg>
      );
    case 'ARE':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#00732F" />
          <rect y="4" width="18" height="4" fill="#f8fafc" />
          <rect y="8" width="18" height="4" fill="#111111" />
          <rect width="4.5" height="12" fill="#FF0000" />
        </svg>
      );
    case 'KWT':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#007A3D" />
          <rect y="4" width="18" height="4" fill="#f8fafc" />
          <rect y="8" width="18" height="4" fill="#CE1126" />
          <path d="M0 0 L4.8 4 L4.8 8 L0 12 Z" fill="#111111" />
        </svg>
      );
    case 'QAT':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#8A1538" />
          <path d="M0 0 L5 0 L6.4 1.5 L5 3 L6.4 4.5 L5 6 L6.4 7.5 L5 9 L6.4 10.5 L5 12 L0 12 Z" fill="#f8fafc" />
        </svg>
      );
    case 'BHR':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#CE1126" />
          <path d="M0 0 L5.2 0 L6.8 1.5 L5.2 3 L6.8 4.5 L5.2 6 L6.8 7.5 L5.2 9 L6.8 10.5 L5.2 12 L0 12 Z" fill="#f8fafc" />
        </svg>
      );
    case 'OMN':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#f8fafc" />
          <rect y="4" width="18" height="4" fill="#DB161B" />
          <rect y="8" width="18" height="4" fill="#008000" />
          <rect width="5" height="12" fill="#DB161B" />
        </svg>
      );
    case 'ISR':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#f8fafc" />
          <rect y="1.4" width="18" height="1.8" fill="#0038B8" />
          <rect y="8.8" width="18" height="1.8" fill="#0038B8" />
          <circle cx="9" cy="6" r="1.7" fill="none" stroke="#0038B8" strokeWidth="0.8" />
        </svg>
      );
    case 'JOR':
    case 'SYR':
    case 'YEM':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#CE1126" />
          <rect y="4" width="18" height="4" fill="#f8fafc" />
          <rect y="8" width="18" height="4" fill="#111111" />
          {cid === 'JOR' && <path d="M0 0 L6 6 L0 12 Z" fill="#007A3D" />}
          {cid === 'SYR' && (
            <>
              <circle cx="6.5" cy="6" r="0.8" fill="#007A3D" />
              <circle cx="11.5" cy="6" r="0.8" fill="#007A3D" />
            </>
          )}
        </svg>
      );
    case 'GBR':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#012169" />
          <path d="M0 0 L18 12 M18 0 L0 12" stroke="#f8fafc" strokeWidth="2" />
          <path d="M0 0 L18 12 M18 0 L0 12" stroke="#C8102E" strokeWidth="0.9" />
          <path d="M9 0 V12 M0 6 H18" stroke="#f8fafc" strokeWidth="3" />
          <path d="M9 0 V12 M0 6 H18" stroke="#C8102E" strokeWidth="1.6" />
        </svg>
      );
    case 'FRA':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="6" height="12" fill="#002395" />
          <rect x="6" width="6" height="12" fill="#f8fafc" />
          <rect x="12" width="6" height="12" fill="#ED2939" />
        </svg>
      );
    case 'DEU':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#111111" />
          <rect y="4" width="18" height="4" fill="#DD0000" />
          <rect y="8" width="18" height="4" fill="#FFCE00" />
        </svg>
      );
    case 'IND':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="4" fill="#FF9933" />
          <rect y="4" width="18" height="4" fill="#f8fafc" />
          <rect y="8" width="18" height="4" fill="#138808" />
          <circle cx="9" cy="6" r="1.1" fill="#000080" />
        </svg>
      );
    case 'PAK':
      return (
        <svg viewBox="0 0 18 12" className={className} aria-hidden="true">
          <rect width="18" height="12" fill="#01411C" />
          <rect width="4.5" height="12" fill="#f8fafc" />
          <circle cx="11.2" cy="6" r="2.5" fill="#f8fafc" />
          <circle cx="12.1" cy="5.7" r="2" fill="#01411C" />
        </svg>
      );
    default:
    {
      const name = countryIdNameAr(cid);
      return (
        <span
          title={name}
          className="shrink-0 rounded-[1.5px] border-s-[3px] bg-black/60 px-0.5 text-[11px] font-bold leading-3 text-slate-100"
          style={{ borderColor: fallbackColor }}
        >
          {name.replace(/^ال/, '').slice(0, 3)}
        </span>
      );
    }
  }
}

/**
 * Simple, readable inline SVG unit-type silhouettes (soldier, tank, cannon, etc.)
 * replacing abstract X / triangle NATO symbols.
 */
export function DivisionIconSvg({
  kind,
  className = 'h-3.5 w-5',
}: {
  kind: BattalionType;
  className?: string;
}) {
  switch (kind) {
    case 'armor':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          {/* Simple tank silhouette */}
          <rect x="8" y="3.2" width="7.2" height="3.6" rx="1.1" fill="currentColor" />
          <line x1="15.2" y1="4.8" x2="22" y2="4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M3.5 7.2 L20.5 7.2 L19 10.6 L4.5 10.6 Z" fill="currentColor" />
          <rect x="3" y="10.8" width="18" height="3.2" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="6.2" cy="12.4" r="0.9" fill="currentColor" />
          <circle cx="10" cy="12.4" r="0.9" fill="currentColor" />
          <circle cx="13.8" cy="12.4" r="0.9" fill="currentColor" />
          <circle cx="17.6" cy="12.4" r="0.9" fill="currentColor" />
        </svg>
      );
    case 'artillery':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          {/* Simple field cannon / howitzer silhouette */}
          <line x1="8.5" y1="8.2" x2="21" y2="3.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="3.5" y1="12.8" x2="12" y2="8.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="12.5" cy="11.2" r="3.1" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="12.5" cy="11.2" r="1" fill="currentColor" />
        </svg>
      );
    case 'mountaineer':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <path d="M2.5 13.5 L9 4 L13 9.5 L16 5.8 L21.5 13.5 Z" fill="currentColor" fillOpacity="0.9" />
          <path d="M7.2 6.8 L9 4 L10.8 6.8 L9 6 Z" fill="#0f172a" fillOpacity="0.55" />
        </svg>
      );
    case 'marine':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <circle cx="12" cy="3.6" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M12 5.2 L12 13.2 M8 7.2 L16 7.2 M5.8 10.2 Q12 15.2 18.2 10.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'paratrooper':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <path d="M4.5 7.5 Q12 1.2 19.5 7.5 Z" fill="currentColor" fillOpacity="0.85" />
          <path d="M6.8 7.5 L12 12.2 L17.2 7.5 M12 7.5 L12 12.2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="12" cy="13.5" r="1.3" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          {/* Simple soldier silhouette */}
          <circle cx="10.2" cy="4.1" r="2.2" fill="currentColor" />
          <path d="M6.4 13.8 C6.4 9.5, 8 7.5, 10.2 7.5 C12.4 7.5, 14 9.5, 14 13.8 Z" fill="currentColor" />
          <line x1="13.2" y1="8.8" x2="19.8" y2="5.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
}

/** Compact inline SVG air role indicator (air superiority fighter vs CAS strike). */
export function AirRoleIconSvg({
  kind,
  className = 'h-4 w-4',
}: {
  kind: 'fighter' | 'cas';
  className?: string;
}) {
  if (kind === 'cas') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M12 2.5 L13.8 7.8 L21.5 10.5 L21.5 13 L13.8 12 L13.2 17.5 L17 20 L17 21.5 L12 20 L7 21.5 L7 20 L10.8 17.5 L10.2 12 L2.5 13 L2.5 10.5 L10.2 7.8 Z"
          fill="currentColor"
        />
        <circle cx="8" cy="14.5" r="1.3" fill="currentColor" fillOpacity="0.7" />
        <circle cx="16" cy="14.5" r="1.3" fill="currentColor" fillOpacity="0.7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2 L13.8 8.5 L21 14 L21 15.8 L13.8 13.5 L13.2 18.5 L16.5 21 L16.5 22 L12 20.6 L7.5 22 L7.5 21 L10.8 18.5 L10.2 13.5 L3 15.8 L3 14 L10.2 8.5 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Compact inline SVG naval role indicator (surface combatant vs amphibious transport). */
export function NavalRoleIconSvg({
  kind,
  className = 'h-4 w-5',
}: {
  kind: 'warship' | 'transport';
  className?: string;
}) {
  if (kind === 'transport') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <path d="M2 10 L4 14 L20 14 L22 10 Z" fill="currentColor" fillOpacity="0.9" />
        <rect x="5" y="6.5" width="9" height="3.5" rx="0.6" fill="currentColor" fillOpacity="0.6" />
        <rect x="15" y="4.5" width="3.5" height="5.5" rx="0.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <path d="M2 10.5 L4.5 14 L19.5 14 L23 10.5 L17 9.5 L4 9.5 Z" fill="currentColor" />
      <path d="M8 9.5 L10 5.5 L14.5 5.5 L16 9.5 Z" fill="currentColor" fillOpacity="0.75" />
      <line x1="12" y1="2.2" x2="12" y2="5.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="16.5" y1="8.2" x2="20.5" y2="7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
