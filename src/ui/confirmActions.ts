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

export function surpriseWarAction(country: number, target: number): PendingAction {
  const name = countryNameAr(target);
  return {
    title: CONFIRM_AR.surpriseWarTitle(name),
    body: CONFIRM_AR.surpriseWarBody,
    confirmLabel: CONFIRM_AR.surpriseWarConfirm,
    command: { type: 'declareWar', country, target, allowSurprise: true },
    successToast: CONFIRM_AR.surpriseWarDone(name),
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
