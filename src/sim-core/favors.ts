/**
 * Favors (P5.16): war aid leaves the nation helped in debt to the helper. A favor is spent once, on
 * one request. A leaf module: the state and its rules only (see warAid.ts for the requests).
 */
import type { Favor, WorldState } from './types';

/** Unspent favors one nation may owe another. */
export const MAX_FAVORS = 3;
/** Days between two shipments of aid to the same nation. */
export const AID_INTERVAL_DAYS = 90;
/** A promised vote is kept for this long. */
export const VOTE_PROMISE_DAYS = 180;

const find = (w: WorldState, creditor: number, debtor: number, state: Favor['state']): Favor | undefined =>
  w.favors.find(
    (f) =>
      f.creditor === creditor &&
      f.debtor === debtor &&
      f.state === state &&
      (state !== 'promisedVote' || w.day <= f.day + VOTE_PROMISE_DAYS),
  );

export function favorsOwed(w: WorldState, creditor: number, debtor: number): number {
  return w.favors.filter((f) => f.creditor === creditor && f.debtor === debtor && f.state === 'owed').length;
}

/** Records the aid; the favor is owed from today. */
export function addFavor(w: WorldState, creditor: number, debtor: number): void {
  // Settled ones are kept only as long as they hold back the next shipment.
  w.favors = w.favors.filter(
    (f) => f.state === 'owed' || w.day <= f.day + (f.state === 'promisedVote' ? VOTE_PROMISE_DAYS : AID_INTERVAL_DAYS),
  );
  const state = favorsOwed(w, creditor, debtor) < MAX_FAVORS ? 'owed' : 'spent';
  w.favors.push({ creditor, debtor, day: w.day, aidDay: w.day, state });
}

export function daysUntilNextAid(w: WorldState, creditor: number, debtor: number): number {
  const last = w.favors.reduce((d, f) => (f.creditor === creditor && f.debtor === debtor ? Math.max(d, f.aidDay) : d), -Infinity);
  return Math.max(0, last + AID_INTERVAL_DAYS - w.day);
}

export function spendFavor(w: WorldState, creditor: number, debtor: number): boolean {
  const favor = find(w, creditor, debtor, 'owed');
  if (!favor) return false;
  favor.state = 'spent';
  favor.day = w.day;
  return true;
}

export function votePromised(w: WorldState, creditor: number, debtor: number): boolean {
  return find(w, creditor, debtor, 'promisedVote') !== undefined;
}

/** Turns a favor into a yes on the creditor's next proposal, in a bloc or the Security Council. */
export function promiseVote(w: WorldState, creditor: number, debtor: number): boolean {
  const favor = find(w, creditor, debtor, 'owed');
  if (!favor || votePromised(w, creditor, debtor)) return false;
  favor.state = 'promisedVote';
  favor.day = w.day;
  return true;
}

/** The promise is used up by a vote it changed. */
export function useVotePromise(w: WorldState, creditor: number, debtor: number): void {
  const favor = find(w, creditor, debtor, 'promisedVote');
  if (!favor) return;
  favor.state = 'spent';
  favor.day = w.day;
}
