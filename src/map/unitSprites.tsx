import { useEffect, useState } from 'react';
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
  if (traits.includes('logistics_wizard') || traits.includes('supply')) {
    return '/assets/generals/gen_logistics.webp';
  }
  if (traits.includes('panzer_leader') || traits.includes('armor')) {
    return '/assets/generals/gen_armor.webp';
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

export function getDivisionIconKind(template?: DivisionTemplate): BattalionType {
  if (!template || template.battalions.length === 0) return 'infantry';
  if (template.battalions.includes('paratrooper')) return 'paratrooper';
  if (template.battalions.includes('marine')) return 'marine';
  if (template.battalions.includes('mountaineer')) return 'mountaineer';
  if (template.battalions.includes('armor')) return 'armor';
  if (template.battalions.includes('artillery')) return 'artillery';
  return 'infantry';
}

/** NATO/HOI4-style compact unit type icon inside division counter. */
export function DivisionIconSvg({ kind }: { kind: BattalionType }) {
  switch (kind) {
    case 'armor':
      return (
        <svg viewBox="0 0 24 14" className="h-3 w-4" aria-hidden="true">
          <rect x="3" y="3" width="18" height="8" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'artillery':
      return (
        <svg viewBox="0 0 24 14" className="h-3 w-4" aria-hidden="true">
          <circle cx="12" cy="7" r="3.6" fill="currentColor" />
        </svg>
      );
    case 'mountaineer':
      return (
        <svg viewBox="0 0 24 14" className="h-3 w-4" aria-hidden="true">
          <path d="M3 12 L10 3 L14 8 L17 5 L21 12 Z" fill="currentColor" />
        </svg>
      );
    case 'marine':
      return (
        <svg viewBox="0 0 24 14" className="h-3 w-4" aria-hidden="true">
          <path d="M12 2 L12 12 M7 5 L17 5 M6 9 Q12 14 18 9" fill="none" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'paratrooper':
      return (
        <svg viewBox="0 0 24 14" className="h-3 w-4" aria-hidden="true">
          <path d="M4 7 Q12 0 20 7 M7 7 L12 13 L17 7" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 14" className="h-3 w-4" aria-hidden="true">
          <line x1="4" y1="2" x2="20" y2="12" stroke="currentColor" strokeWidth="1.7" />
          <line x1="20" y1="2" x2="4" y2="12" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
  }
}
