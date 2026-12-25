/** Colours of the economy and relations lenses: the map paints with them and the legend explains them. */
export const ECON_HEAT = {
  strong: '#10b981',
  healthy: '#38bdf8',
  moderate: '#eab308',
  strained: '#f97316',
  distressed: '#e11d48',
} as const;

export const CONFLICT_HEAT = {
  player: '#fbbf24',
  ally: '#06b6d4',
  friendly: '#10b981',
  warm: '#3b82f6',
  neutral: '#475569',
  tense: '#f59e0b',
  hostile: '#be123c',
  war: '#dc2626',
} as const;

/** Combined wealth and stability, 0..100. */
export function econHeatColor(gdp: number, stability: number): string {
  const score = Math.min(45, Math.log10(Math.max(1, gdp)) * 12) + stability * 0.55;
  if (score >= 82) return ECON_HEAT.strong;
  if (score >= 66) return ECON_HEAT.healthy;
  if (score >= 52) return ECON_HEAT.moderate;
  if (score >= 38) return ECON_HEAT.strained;
  return ECON_HEAT.distressed;
}

export function conflictHeatColor(rel: number, isAllied: boolean, atWar: boolean, isPlayer: boolean): string {
  if (atWar) return CONFLICT_HEAT.war;
  if (isPlayer) return CONFLICT_HEAT.player;
  if (isAllied) return CONFLICT_HEAT.ally;
  if (rel >= 40) return CONFLICT_HEAT.friendly;
  if (rel >= 10) return CONFLICT_HEAT.warm;
  if (rel > -25) return CONFLICT_HEAT.neutral;
  if (rel > -55) return CONFLICT_HEAT.tense;
  return CONFLICT_HEAT.hostile;
}
