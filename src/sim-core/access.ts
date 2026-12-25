/** Military access: the right to march through a friend's land without an alliance. A leaf module. */
import type { WorldState } from './types';
import { findWar, isAllied } from './util';

export const ACCESS_DAYS = 365;

export function accessUntil(w: WorldState, guest: number, host: number): number | null {
  if (findWar(w, guest, host)) return null;
  return w.militaryAccess.find((a) => a.guest === guest && a.host === host && a.untilDay > w.day)?.untilDay ?? null;
}

export function grantAccess(w: WorldState, guest: number, host: number): void {
  endAccess(w, guest, host);
  w.militaryAccess.push({ guest, host, untilDay: w.day + ACCESS_DAYS });
}

/** A war, sanctions, the host or the guest itself ends it for good. */
export function endAccess(w: WorldState, guest: number, host: number): void {
  w.militaryAccess = w.militaryAccess.filter((a) => a.untilDay > w.day && !(a.guest === guest && a.host === host));
}

/** Ground a nation's divisions may cross in peace: its own, an ally's, or a host's. */
export function mayCross(w: WorldState, c: number, owner: number): boolean {
  return owner === c || (owner >= 0 && (isAllied(w, c, owner) || accessUntil(w, c, owner) !== null));
}
