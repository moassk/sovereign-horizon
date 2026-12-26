/** Saves from before a nation joined the map: the newcomer is added as it stood on the first day. */

/** Lists that grow with play and are never one entry per nation. */
const NOT_PER_NATION = new Set(['events', 'causalLinks', 'fleets', 'convoyRoutes', 'resourceTrades', 'newspaperHistory', 'foreignInvestments']);

/** Nations are only ever added at the end of the table, so the index of every older one stays the same. */
export function addMissingNations<T extends { gdpBillions: number[] }>(data: T, fresh: T): T {
  const [before, now] = [data.gdpBillions.length, fresh.gdpBillions.length];
  if (before >= now) return data;
  const out: Record<string, unknown> = { ...data };
  for (const [key, start] of Object.entries(fresh)) {
    const old = out[key];
    if (NOT_PER_NATION.has(key) || !Array.isArray(start) || !Array.isArray(old) || old.length === 0) continue;
    if (start.length === now * now && old.length === before * before) {
      // One row and one column more in every table of pairs.
      const table = start.slice();
      for (let a = 0; a < before; a++) for (let b = 0; b < before; b++) table[a * now + b] = old[a * before + b];
      out[key] = table;
    } else if (start.length % now === 0 && old.length === (start.length / now) * before) {
      out[key] = [...old, ...structuredClone(start.slice(old.length))];
    }
  }
  renumber(out, before);
  // A newcomer that starts in a bloc takes its seat there.
  const blocs = (fresh as { blocs?: Bloc[] }).blocs;
  out.blocs = (out.blocs as Bloc[] | undefined)?.map((b) => ({
    ...b,
    members: [...b.members, ...(blocs?.find((x) => x.id === b.id)?.members.filter((c) => c >= before) ?? [])],
  }));
  return out as T;
}

interface Bloc { id: string; members: number[] }
interface Numbered { id: number; assignedDivisionIds?: number[] }

/** The newcomers' divisions and officers take numbers that nobody in the save has. */
function renumber(out: Record<string, unknown>, before: number): void {
  const ids = new Map<number, number>();
  for (const division of ((out.divisions as Numbered[][] | undefined) ?? []).slice(before).flat()) {
    const id = (out.nextDivisionId as number)++;
    ids.set(division.id, id);
    division.id = id;
  }
  const officers = [
    ...((out.fieldMarshals as Numbered[] | undefined) ?? []).slice(before),
    ...((out.generals as Numbered[][] | undefined) ?? []).slice(before).flat(),
  ];
  for (const officer of officers) {
    officer.id = (out.nextOfficerId as number)++;
    officer.assignedDivisionIds = officer.assignedDivisionIds?.map((id) => ids.get(id) ?? id);
  }
}
