export const WEEKDAY_CN = ['一', '二', '三', '四', '五', '六', '日'] as const;

export const pad2 = (n: number): string => String(n).padStart(2, '0');

/** 本地时区的 YYYY-MM-DD */
export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function fromDateStr(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function todayStr(now: Date = new Date()): string {
  return toDateStr(now);
}

export function isValidDateStr(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toDateStr(fromDateStr(s)) === s;
}

export function addDays(dateStr: string, delta: number): string {
  const d = fromDateStr(dateStr);
  d.setDate(d.getDate() + delta);
  return toDateStr(d);
}

/** 周一=1 ... 周日=7 */
export function weekday(dateStr: string): number {
  const day = fromDateStr(dateStr).getDay();
  return day === 0 ? 7 : day;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** 月历格子（周一开头），前后补 null 直到整周 */
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(year, month - 1, 1);
  const lead = first.getDay() === 0 ? 6 : first.getDay() - 1;
  const total = daysInMonth(year, month);
  const cells: (string | null)[] = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push(`${year}-${pad2(month)}-${pad2(d)}`);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** 12月27日 · 周日 */
export function formatCN(dateStr: string): string {
  const d = fromDateStr(dateStr);
  return `${d.getMonth() + 1}月${d.getDate()}日 · 周${WEEKDAY_CN[weekday(dateStr) - 1]}`;
}

/** 2026年12月 */
export function formatMonth(year: number, month: number): string {
  return `${year}年${month}月`;
}

/** MM-DD */
export function formatShortDate(dateStr: string): string {
  return dateStr.slice(5);
}

/** 12-27 21:40 */
export function formatShortDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 今天 21:40 / 昨天 09:12 / 12-25 09:12 / 2025-12-25 09:12 */
export function formatDateTime(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const ds = toDateStr(d);
  const today = toDateStr(now);
  if (ds === today) return `今天 ${hm}`;
  if (ds === addDays(today, -1)) return `昨天 ${hm}`;
  if (d.getFullYear() === now.getFullYear()) {
    return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${hm}`;
  }
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${hm}`;
}

/** 2026-12-27 21:40（邮件正文用） */
export function formatFullDateTime(d: Date): string {
  return `${toDateStr(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 所在周的周一到周日 */
export function weekDates(dateStr: string): string[] {
  const offset = weekday(dateStr) - 1;
  const monday = addDays(dateStr, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** a - b 的天数差 */
export function diffDays(a: string, b: string): number {
  const ms = fromDateStr(a).getTime() - fromDateStr(b).getTime();
  return Math.round(ms / 86_400_000);
}
