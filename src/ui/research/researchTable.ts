import type { ResearchBranch, ResearchCategory, ResearchItemView } from '../../sim-core';

/** The columns of the table: each one starts at its year and runs to the next. */
export const RESEARCH_ERAS = [1985, 1995, 2005, 2015, 2025] as const;

export const BRANCHES: ResearchBranch[] = [
  'smallArms',
  'support',
  'vehicles',
  'tanks',
  'artillery',
  'antiTank',
  'airDefense',
  'air',
  'helicopters',
  'navy',
  'industry',
  'construction',
  'power',
  'health',
];

const BRANCH_OF: Record<ResearchCategory, ResearchBranch> = {
  artillery: 'artillery',
  tanks: 'tanks',
  air: 'air',
  helicopters: 'helicopters',
  navy: 'navy',
  industry: 'industry',
};

export const eraOf = (year: number): number => {
  let era = 0;
  for (let i = 0; i < RESEARCH_ERAS.length; i++) if (year >= RESEARCH_ERAS[i]) era = i;
  return era;
};

export interface ResearchRow {
  lineAr: string;
  /** One list for each era, by year. */
  cells: ResearchItemView[][];
}

/** The table: branches in a fixed order, a row for each line of research, a cell for each era. */
export function researchTable(items: readonly ResearchItemView[]): { branch: ResearchBranch; rows: ResearchRow[] }[] {
  return BRANCHES.map((branch) => {
    const mine = items.filter((i) => (i.branch ?? BRANCH_OF[i.category]) === branch);
    const lines = [...new Set(mine.map((i) => i.lineAr))];
    return {
      branch,
      rows: lines.map((lineAr) => ({
        lineAr,
        cells: RESEARCH_ERAS.map((_, era) =>
          mine.filter((i) => i.lineAr === lineAr && eraOf(i.year) === era).sort((a, b) => a.year - b.year),
        ),
      })),
    };
  }).filter((b) => b.rows.length > 0);
}
