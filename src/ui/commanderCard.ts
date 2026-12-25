/** The five figures on a commander's card. */
import { COMMANDER_AR, countryNameAr } from '../i18n/ar';
import type { ActiveBattle, DivisionUnit } from '../sim-core';

export interface CommanderStatus {
  divisions: number;
  front: string;
  order: string;
  /** Average strength times organization, percent. */
  readiness: number;
  supply: number;
}

export function commanderStatus(
  divisions: readonly DivisionUnit[],
  frontTargets: readonly number[],
  battles: readonly ActiveBattle[],
  enemies: ReadonlySet<number>,
): CommanderStatus {
  const ids = new Set(divisions.map((d) => d.id));
  const mean = (value: (d: DivisionUnit) => number) =>
    divisions.length === 0 ? 0 : Math.round(divisions.reduce((s, d) => s + value(d), 0) / divisions.length);
  const targets = [...new Set(frontTargets)];
  const fighting = battles.some((b) =>
    [...b.attackerDivisionIds, ...b.defenderDivisionIds].some((id) => ids.has(id)),
  );
  const order = divisions.length === 0
    ? COMMANDER_AR.orders.none
    : fighting
      ? COMMANDER_AR.orders.fighting
      : divisions.some((d) => d.targetZoneId)
        ? COMMANDER_AR.orders.moving
        : targets.some((t) => enemies.has(t))
          ? COMMANDER_AR.orders.attacking
          : targets.length > 0
            ? COMMANDER_AR.orders.guarding
            : COMMANDER_AR.orders.holding;
  return {
    divisions: divisions.length,
    front: targets.length > 0 ? targets.map((t) => countryNameAr(t)).join('، ') : COMMANDER_AR.noFront,
    order,
    readiness: mean((d) => d.strength * Math.min(1, d.organization / Math.max(1, d.stats.organization))),
    supply: mean((d) => d.supplyStatus),
  };
}

const RANK = '(?:ال)?(?:فريق|لواء|مشير|جنرال|أدميرال|عميد|ماريشال)';
const DOUBLE_RANK = new RegExp(`^(?:المشير|اللواء)\\s+(?=${RANK}(?:\\s|$))`);
const RANK_THEN_NAME = new RegExp(`^(${RANK}(?:\\s+أول)?(?:\\s+(?:ال)?ركن)?)\\s+(?!الأعلى|قائد)(.+)$`);

/** Splits an officer's full title, so that the card can show the whole name on its own line. */
export function splitRank(title: string): { rank: string; name: string } {
  const single = officerName(title);
  const m = RANK_THEN_NAME.exec(single);
  return m ? { rank: m[1]!, name: m[2]! } : { rank: '', name: single };
}

/** The title without the doubled rank: «الفريق أول ركن صالح بن علي المحيا». */
export function officerName(title: string): string {
  return title.replace(DOUBLE_RANK, '');
}
