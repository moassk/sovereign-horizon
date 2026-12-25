/**
 * Pure deterministic calendar starting 2000-01-01 (Day 0) through 2040-12-31.
 */
export const START_YEAR = 2000;
export const END_YEAR = 2040;

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInYear(y: number): number {
  return isLeap(y) ? 366 : 365;
}

export function daysInMonth(y: number, m: number): number {
  return m === 1 && isLeap(y) ? 29 : MONTH_DAYS[m];
}

export interface SimDate {
  year: number;
  /** 0-based month (0 = Jan, 11 = Dec). */
  month: number;
  /** 1-based day of month. */
  day: number;
}

let lastDay = -1;
let lastDate: Readonly<SimDate> = { year: START_YEAR, month: 0, day: 1 };

/** Asked thousands of times about the same day, so the last answer is kept. */
export function dayToDate(dayIndex: number): SimDate {
  if (dayIndex !== lastDay) {
    lastDate = countDate(dayIndex);
    lastDay = dayIndex;
  }
  return { ...lastDate };
}

function countDate(dayIndex: number): SimDate {
  let y = START_YEAR;
  let d = Math.max(0, Math.floor(dayIndex));
  while (d >= daysInYear(y)) {
    d -= daysInYear(y);
    y++;
  }
  let m = 0;
  while (d >= daysInMonth(y, m)) {
    d -= daysInMonth(y, m);
    m++;
  }
  return { year: y, month: m, day: d + 1 };
}

export function totalCampaignDays(): number {
  let n = 0;
  for (let y = START_YEAR; y <= END_YEAR; y++) n += daysInYear(y);
  return n;
}

export function isWeekBoundary(dayIndex: number): boolean {
  return (dayIndex + 1) % 7 === 0;
}

export function isMonthBoundary(dayIndex: number): boolean {
  return dayToDate(dayIndex + 1).day === 1;
}
