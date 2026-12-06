/**
 * Lightweight UTC offset formatter (separated from timezone/regional override tables
 * so UI components can format offsets without pulling 60+ kB of TZ rules into the entry bundle).
 */
export function formatOffsetSeconds(sec: number, includeSecondsIfNonZero = true): string {
  const sign = sec >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(sec));
  const hh = String(Math.floor(abs / 3600)).padStart(2, '0');
  const mm = String(Math.floor((abs % 3600) / 60)).padStart(2, '0');
  const ss = abs % 60;
  if (includeSecondsIfNonZero && ss !== 0) {
    return `${sign}${hh}:${mm}:${String(ss).padStart(2, '0')}`;
  }
  return `${sign}${hh}:${mm}`;
}
