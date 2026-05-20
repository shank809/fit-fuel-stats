import { todayISO } from '@/lib/macros';

export type HistoryRangePreset = '7d' | '30d' | '3m' | '6m' | 'all';

/** Inclusive ISO date bounds for history presets (local calendar days). */
export function getHistoryRangeBounds(preset: HistoryRangePreset, endDate: string = todayISO()): { from: string; to: string } {
  const to = endDate;
  if (preset === 'all') {
    return { from: '2000-01-01', to };
  }
  const days =
    preset === '7d' ? 7 : preset === '30d' ? 30 : preset === '3m' ? 90 : 180;
  const t = new Date(to + 'T12:00:00');
  t.setDate(t.getDate() - (days - 1));
  const from = t.toISOString().slice(0, 10);
  return { from, to };
}

export function addDaysISO(iso: string, deltaDays: number): string {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/** Monday-start week containing `anchor` (ISO date). */
export function startOfWeekMondayISO(anchor: string = todayISO()): string {
  const d = new Date(anchor + 'T12:00:00');
  const day = d.getDay(); // 0 Sun … 6 Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function weekRangeFromOffset(weekOffset: number, anchor: string = todayISO()): { start: string; end: string } {
  const mon = startOfWeekMondayISO(anchor);
  const start = addDaysISO(mon, weekOffset * 7);
  const end = addDaysISO(start, 6);
  return { start, end };
}

/** Mon → Sun inclusive when `weekStartMonday` is the Monday ISO date. */
export function enumerateWeekDaysAscending(weekStartMonday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysISO(weekStartMonday, i));
}

/** Descending list of every calendar day from `to` down to `from` (inclusive). */
export function enumerateDaysDescending(from: string, to: string): string[] {
  const out: string[] = [];
  const cur = new Date(to + 'T12:00:00');
  const stop = new Date(from + 'T12:00:00');
  while (cur >= stop) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() - 1);
  }
  return out;
}
