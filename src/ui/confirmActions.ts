import { CONFIRM_AR, countryNameAr } from '../i18n/ar';
import type { PlayerCommand } from '../sim-core';

/** A player action that is only sent after an explicit confirmation. */
export interface PendingAction {
  title: string;
  body: string;
  confirmLabel: string;
  command: PlayerCommand;
  successToast: string;
}

export interface WarJoinerItem {
  country: number;
  reason?: string;
  reasonAr: string;
  certain: boolean;
}

export function surpriseWarAction(
  country: number,
  target: number,
  joiners?: readonly WarJoinerItem[],
  /** The exact figure of the engine (`surpriseWarTension`); 18 before the leaders soften it. */
  tension = 18,
): PendingAction {
  const name = countryNameAr(target);
  const joinersText =
    joiners && joiners.length > 0
      ? `\n\nالدول التي قد تدخل الحرب ضدك:\n${joiners
          .map((j) => {
            const fallbackReason =
              j.reason === 'overlord' ? 'دولة تابعة تدافع عن الدولة المهيمنة' : '';
            const reasonText = j.reasonAr || fallbackReason;
            return `• ${countryNameAr(j.country)} (${j.certain ? 'مؤكد' : 'محتمل'}): ${reasonText}`;
          })
          .join('\n')}`
      : '';
  return {
    title: CONFIRM_AR.surpriseWarTitle(name),
    body: `${CONFIRM_AR.surpriseWarBody(tension)}${joinersText}`,
    confirmLabel: CONFIRM_AR.surpriseWarConfirm,
    command: { type: 'declareWar', country, target, allowSurprise: true },
    successToast: CONFIRM_AR.surpriseWarDone(name),
  };
}

export function joinWarAction(country: number, side: number, enemy: number): PendingAction {
  const [sideAr, enemyAr] = [countryNameAr(side), countryNameAr(enemy)];
  return {
    title: CONFIRM_AR.joinWarTitle(enemyAr),
    body: CONFIRM_AR.joinWarBody(sideAr, enemyAr),
    confirmLabel: CONFIRM_AR.joinWarConfirm,
    command: { type: 'joinRegionalWar', country, side, enemy },
    successToast: CONFIRM_AR.joinWarDone(sideAr),
  };
}

export function deterrenceSignalAction(country: number, target: number): PendingAction {
  const name = countryNameAr(target);
  return {
    title: CONFIRM_AR.signalTitle(name),
    body: CONFIRM_AR.signalBody,
    confirmLabel: CONFIRM_AR.signalConfirm,
    command: { type: 'signalDeterrence', country, target },
    successToast: CONFIRM_AR.signalDone(name),
  };
}

/** Taking what an occupied zone holds; its people remember it. */
export function lootAction(country: number, zoneId: string, name: string): PendingAction {
  return {
    title: CONFIRM_AR.lootTitle(name),
    body: CONFIRM_AR.lootBody,
    confirmLabel: CONFIRM_AR.lootConfirm,
    command: { type: 'lootZone', country, zoneId },
    successToast: CONFIRM_AR.lootDone(name),
  };
}

export function scorchedEarthAction(country: number, zoneId: string, name: string): PendingAction {
  return {
    title: CONFIRM_AR.scorchTitle(name),
    body: CONFIRM_AR.scorchBody,
    confirmLabel: CONFIRM_AR.scorchConfirm,
    command: { type: 'scorchedEarth', country, zoneId },
    successToast: CONFIRM_AR.scorchDone(name),
  };
}

export function disbandAction(country: number, divisionId: number, name: string): PendingAction {
  return {
    title: CONFIRM_AR.disbandTitle(name),
    body: CONFIRM_AR.disbandBody,
    confirmLabel: CONFIRM_AR.disbandConfirm,
    command: { type: 'disbandDivision', country, divisionId },
    successToast: CONFIRM_AR.disbandDone(name),
  };
}
