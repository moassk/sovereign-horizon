import type { StrategicResourceId } from '../../sim-core';

/** Our own simple two-colour drawings of the five resources. */
export function ResourceIcon({ resource, className = 'h-7 w-7' }: { resource: StrategicResourceId; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {resource === 'oil' && (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" fill="#475569" />
          <path d="M5 9h14M5 15h14" stroke="#1e293b" strokeWidth="1.5" />
          <path d="M12 8.5c2 2.6 3 4 3 5.3a3 3 0 0 1-6 0c0-1.3 1-2.7 3-5.3Z" fill="#D4A13E" />
        </>
      )}
      {resource === 'steel' && (
        <>
          <path d="M3 17l3-5h7l-3 5Z" fill="#94a3b8" />
          <path d="M12 17l3-5h6l-2 5Z" fill="#64748b" />
          <path d="M7.5 11l3-5h7l-3 5Z" fill="#cbd5e1" />
        </>
      )}
      {resource === 'aluminum' && (
        <>
          <path d="M12 4l8 4-8 4-8-4Z" fill="#e2e8f0" />
          <path d="M4 12l8 4 8-4v2l-8 4-8-4Z" fill="#7dd3fc" />
        </>
      )}
      {resource === 'chromium' && (
        <>
          <path d="M7 5h10l4 6-9 9-9-9Z" fill="#5eead4" />
          <path d="M3 11h18L12 20Z" fill="#0f766e" />
        </>
      )}
      {resource === 'rareEarths' && (
        <>
          <circle cx="12" cy="12" r="3" fill="#D4A13E" />
          <g fill="none" stroke="#c4b5fd" strokeWidth="1.5">
            <ellipse cx="12" cy="12" rx="9" ry="3.6" />
            <ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)" />
            <ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)" />
          </g>
        </>
      )}
    </svg>
  );
}
