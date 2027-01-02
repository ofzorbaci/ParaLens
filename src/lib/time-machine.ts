// "Zaman makinesi": one timeline of months, from the first CPI month up to the latest published one
// ("today") and on into the next ten years at an inflation rate the user picks.

import { monthsBetween, type CpiIndex } from './cpi';
import { formatMonth } from './format';
import { addMonths } from './series';

/** How far past today the timeline runs, in months. */
export const FUTURE_MONTHS = 120;

export type TimeStop = {
  when: 'past' | 'today' | 'future';
  label: string;
  /** price level at the later end over the earlier one: 14 means prices are 14 times as high */
  factor: number;
  /** what 100 lira kept as cash can still buy at the later end, in lira of the earlier one */
  left: number;
};

/** The step that stands for today; the timeline has `todayStep + FUTURE_MONTHS + 1` steps. */
export function todayStep(index: CpiIndex): number {
  return monthsBetween(index.first, index.last);
}

/** The step of January of `year`, kept inside the published months. */
export function stepOfYear(index: CpiIndex, year: number): number {
  return Math.max(0, Math.min(todayStep(index), monthsBetween(index.first, `${year}-01`)));
}

export function timeStop(index: CpiIndex, step: number, yearlyRate: number): TimeStop {
  const now = todayStep(index);
  if (step === now) return { when: 'today', label: 'Bugün', factor: 1, left: 100 };
  if (step < now) {
    const month = addMonths(index.first, step);
    const factor = index.levels.get(index.last)! / index.levels.get(month)!;
    return { when: 'past', label: formatMonth(month), factor, left: 100 / factor };
  }
  const ahead = step - now;
  const factor = Math.pow(1 + yearlyRate / 100, ahead / 12);
  const years = Math.floor(ahead / 12);
  const months = ahead % 12;
  const label = [years && `${years} yıl`, months && `${months} ay`].filter(Boolean).join(' ');
  return { when: 'future', label: `${label} sonra`, factor, left: 100 / factor };
}
