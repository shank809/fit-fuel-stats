export function formatFoodLogTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** `HH:mm` for `<input type="time" />` from an ISO timestamp (local wall clock). */
export function localTimeInputValueFromLoggedAt(iso: string | null | undefined): string {
  if (!iso) return '12:00';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '12:00';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Build `logged_at` for the journal day `logDate` (YYYY-MM-DD) at local `HH:mm`.
 * Uses a noon anchor on `logDate` before applying hours to avoid calendar shift across time zones.
 */
export function composeLoggedAtIso(logDate: string, timeHHmm: string): string {
  const parts = timeHHmm.split(':');
  const hh = Math.min(23, Math.max(0, parseInt(parts[0] ?? '12', 10) || 0));
  const mm = Math.min(59, Math.max(0, parseInt(parts[1] ?? '0', 10) || 0));
  const d = new Date(`${logDate}T12:00:00`);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
}

