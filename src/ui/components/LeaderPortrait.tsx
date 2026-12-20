import { useEffect, useMemo, useState } from 'react';
import type { PortraitFallbackStyle } from '../../data/profiles/extendedTypes';
import { useSimStore } from '../store';

/**
 * Automatically discovers any local cartoon portraits placed in `public/assets/portraits/`.
 * Checks `.png`, `.webp`, `.jpg` without firing 404 network requests for missing files,
 * and falls back cleanly to a culturally-styled cartoon SVG portrait if none exists or on load error.
 */
const DISCOVERED_PORTRAIT_FILES = Object.keys(
  import.meta.glob('/public/assets/portraits/*.{png,webp,jpg,jpeg}', { eager: false }),
);

const PORTRAIT_EXT_ORDER = ['webp', 'png', 'jpg', 'jpeg'] as const;

function candidatePortraitUrls(portraitId: string): string[] {
  const urls: string[] = [];
  for (const ext of PORTRAIT_EXT_ORDER) {
    const publicPath = `/public/assets/portraits/${portraitId}.${ext}`;
    if (DISCOVERED_PORTRAIT_FILES.includes(publicPath)) {
      urls.push(`/assets/portraits/${portraitId}.${ext}`);
    }
  }
  return urls;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export interface LeaderPortraitProps {
  portraitId: string;
  nameAr: string;
  fallbackStyle?: PortraitFallbackStyle;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-10 w-10',
  md: 'h-12 w-12',
  lg: 'h-16 w-16',
};

function StylizedPortraitSvg({
  portraitId,
  fallbackStyle,
  nameAr,
}: {
  portraitId: string;
  fallbackStyle: PortraitFallbackStyle;
  nameAr: string;
}) {
  const seed = hashSeed(portraitId);
  const skinTones = ['#e8be9e', '#dca884', '#c9936d', '#e5b996'];
  const skin = skinTones[seed % skinTones.length];
  const hasBeard = fallbackStyle === 'gulf_bisht' || fallbackStyle === 'turban_cloak' || seed % 3 === 0;
  const beardColor = seed % 2 === 0 ? '#334155' : '#475569';
  const tieColors = ['#b91c1c', '#1d4ed8', '#0f766e', '#92400e'];
  const tie = tieColors[seed % tieColors.length];

  return (
    <svg
      viewBox="0 0 80 80"
      className="h-full w-full"
      role="img"
      aria-label={nameAr}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`bg-${portraitId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>

      {/* Background */}
      <rect width="80" height="80" fill={`url(#bg-${portraitId})`} />
      <circle cx="40" cy="36" r="30" fill="#38bdf8" opacity="0.06" />

      {/* ==================== STYLE 1: GULF BISHT & SHEMAGH ==================== */}
      {fallbackStyle === 'gulf_bisht' && (
        <g>
          {/* Bisht cloak & golden trim */}
          <path d="M10 80 C12 58 24 52 40 52 C56 52 68 58 70 80 Z" fill="#1c1917" />
          <path d="M31 53 L36 80 L44 80 L49 53 Z" fill="#f8fafc" />
          <path d="M29 53 L34 80" stroke="#eab308" strokeWidth="2.4" />
          <path d="M51 53 L46 80" stroke="#eab308" strokeWidth="2.4" />
          {/* Shemagh drape behind head */}
          <path d="M20 34 C19 46 21 57 25 62 L55 62 C59 57 61 46 60 34 Z" fill="#f8fafc" />
          <path d="M22 38 L58 38 M21 44 L59 44 M22 50 L58 50" stroke="#dc2626" strokeWidth="1.4" strokeDasharray="3 2" opacity="0.7" />
          {/* Neck & Head */}
          <rect x="35" y="45" width="10" height="10" rx="4" fill={skin} />
          <ellipse cx="40" cy="35" rx="13" ry="15" fill={skin} />
          {/* Shemagh top & Iqal */}
          <path d="M24 31 C24 18 32 14 40 14 C48 14 56 18 56 31 C52 25 28 25 24 31 Z" fill="#f8fafc" />
          <path d="M26 24 L54 24" stroke="#dc2626" strokeWidth="1.3" strokeDasharray="2.5 2" opacity="0.75" />
          <ellipse cx="40" cy="21" rx="15" ry="3.2" fill="#0f172a" stroke="#334155" strokeWidth="1" />
          {/* Eyes & facial features */}
          <circle cx="35" cy="34" r="1.5" fill="#0f172a" />
          <circle cx="45" cy="34" r="1.5" fill="#0f172a" />
          <path d="M32 30.5 Q35 29.2 38 30.5 M42 30.5 Q45 29.2 48 30.5" stroke="#1e293b" strokeWidth="1.3" fill="none" />
          {hasBeard && (
            <path d="M30 41 Q40 49 50 41 L48 46 Q40 52 32 46 Z" fill={beardColor} opacity="0.85" />
          )}
          <path d="M36 41 Q40 43 44 41" stroke="#334155" strokeWidth="1.3" fill="none" />
        </g>
      )}

      {/* ==================== STYLE 2: MILITARY UNIFORM ==================== */}
      {fallbackStyle === 'military_uniform' && (
        <g>
          {/* Uniform shoulders */}
          <path d="M10 80 C12 58 24 53 40 53 C56 53 68 58 70 80 Z" fill="#3f4f38" />
          {/* Epaulets with gold stars */}
          <rect x="16" y="56" width="12" height="5" rx="1.5" fill="#eab308" />
          <rect x="52" y="56" width="12" height="5" rx="1.5" fill="#eab308" />
          {/* Collar, shirt & tie */}
          <polygon points="34,53 40,68 46,53" fill="#e2e8f0" />
          <polygon points="38.5,56 41.5,56 41,70 40,73 39,70" fill="#1e293b" />
          {/* Medal ribbon bar */}
          <rect x="46" y="64" width="11" height="4" rx="0.8" fill="#dc2626" />
          <rect x="49" y="64" width="3" height="4" fill="#facc15" />
          <rect x="53" y="64" width="2.5" height="4" fill="#38bdf8" />
          {/* Neck & Head */}
          <rect x="35" y="45" width="10" height="10" rx="4" fill={skin} />
          <ellipse cx="40" cy="36" rx="13" ry="14.5" fill={skin} />
          {/* Peaked military officer cap */}
          <path d="M23 27 L27 15 Q40 11 53 15 L57 27 Z" fill="#364530" stroke="#1e293b" strokeWidth="1" />
          <rect x="24" y="25" width="32" height="3.5" rx="1" fill="#1e293b" />
          <ellipse cx="40" cy="28.5" rx="15" ry="2.2" fill="#0f172a" />
          <circle cx="40" cy="20" r="2.6" fill="#eab308" />
          {/* Eyes & mustache */}
          <circle cx="35" cy="35" r="1.5" fill="#0f172a" />
          <circle cx="45" cy="35" r="1.5" fill="#0f172a" />
          <path d="M32 31.5 Q35 30.2 38 31.5 M42 31.5 Q45 30.2 48 31.5" stroke="#1e293b" strokeWidth="1.4" fill="none" />
          <path d="M34 41.5 Q40 39.5 46 41.5" stroke="#334155" strokeWidth="2.1" strokeLinecap="round" fill="none" />
        </g>
      )}

      {/* ==================== STYLE 3: TURBAN & CLOAK ==================== */}
      {fallbackStyle === 'turban_cloak' && (
        <g>
          {/* Aba cloak */}
          <path d="M10 80 C12 58 24 52 40 52 C56 52 68 58 70 80 Z" fill="#27272a" />
          <path d="M24 54 L28 80 M56 54 L52 80" stroke="#52525b" strokeWidth="1.6" />
          <path d="M34 53 Q40 60 46 53 L45 80 L35 80 Z" fill="#3f3f46" />
          {/* Neck & Head */}
          <rect x="35" y="45" width="10" height="10" rx="4" fill={skin} />
          <ellipse cx="40" cy="36" rx="13" ry="14.5" fill={skin} />
          {/* Layered Turban */}
          <ellipse cx="40" cy="21" rx="17" ry="9.5" fill={seed % 2 === 0 ? '#18181b' : '#e2e8f0'} stroke="#475569" strokeWidth="1" />
          <path d="M25 22 Q40 16 55 22" stroke="#64748b" strokeWidth="1.4" fill="none" />
          <path d="M27 18 Q40 13 53 18" stroke="#64748b" strokeWidth="1.1" fill="none" />
          {/* Eyes & full trimmed beard */}
          <circle cx="35" cy="34.5" r="1.5" fill="#0f172a" />
          <circle cx="45" cy="34.5" r="1.5" fill="#0f172a" />
          <path d="M29 39 Q40 54 51 39 L49 48 Q40 56 31 48 Z" fill="#64748b" />
          <path d="M36 42 Q40 43.5 44 42" stroke="#1e293b" strokeWidth="1.2" fill="none" />
        </g>
      )}

      {/* ==================== STYLE 4: WESTERN SUIT ==================== */}
      {fallbackStyle === 'western_suit' && (
        <g>
          {/* Tailored suit jacket */}
          <path d="M10 80 C12 58 24 53 40 53 C56 53 68 58 70 80 Z" fill="#1e293b" />
          <polygon points="32,53 40,70 48,53" fill="#f8fafc" />
          <polygon points="38.2,56 41.8,56 41.2,72 40,75 38.8,72" fill={tie} />
          <polygon points="27,54 34,68 32,53" fill="#334155" />
          <polygon points="53,54 46,68 48,53" fill="#334155" />
          {/* Neck & Head */}
          <rect x="35" y="45" width="10" height="10" rx="4" fill={skin} />
          <ellipse cx="40" cy="35" rx="13" ry="15" fill={skin} />
          {/* Hair */}
          <path d="M27 31 C27 18 53 18 53 31 C49 24 32 23 27 31 Z" fill={seed % 2 === 0 ? '#475569' : '#94a3b8'} />
          {/* Eyes & expression */}
          <circle cx="35" cy="34.5" r="1.5" fill="#0f172a" />
          <circle cx="45" cy="34.5" r="1.5" fill="#0f172a" />
          <path d="M32 30.5 Q35 29.5 38 30.5 M42 30.5 Q45 29.5 48 30.5" stroke="#334155" strokeWidth="1.3" fill="none" />
          <path d="M36 42 Q40 44 44 42" stroke="#7c2d12" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        </g>
      )}
    </svg>
  );
}

export function LeaderPortrait({
  portraitId,
  nameAr,
  fallbackStyle = 'western_suit',
  size = 'md',
  className = '',
}: LeaderPortraitProps) {
  const portraitMode = useSimStore((s) => s.portraitMode);
  const candidates = useMemo(() => candidatePortraitUrls(portraitId), [portraitId]);
  const [attemptIdx, setAttemptIdx] = useState(0);

  useEffect(() => {
    setAttemptIdx(0);
  }, [portraitId]);

  const activeUrl =
    portraitMode === 'svg_only'
      ? null
      : attemptIdx < candidates.length
        ? candidates[attemptIdx]
        : null;

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg border border-slate-700/80 bg-slate-900 shadow-inner ${SIZE_CLASSES[size]} ${className}`}
    >
      {activeUrl ? (
        <img
          src={activeUrl}
          alt={nameAr}
          className="h-full w-full object-cover"
          onError={() => setAttemptIdx((i) => i + 1)}
        />
      ) : (
        <StylizedPortraitSvg portraitId={portraitId} fallbackStyle={fallbackStyle} nameAr={nameAr} />
      )}
    </div>
  );
}
