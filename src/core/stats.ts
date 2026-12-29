import type { AppData, Plan } from './types';
import { addDays, daysInMonth, diffDays, pad2, toDateStr, weekday, weekDates } from './date';

export const BACKUP_REMINDER_DAYS = 14;

/** 计划创建日期（YYYY-MM-DD），用于避免把创建之前的日期算成"漏打卡" */
export function planCreatedDate(plan: Plan): string | null {
  if (!plan.createdAt) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(plan.createdAt)) return plan.createdAt;
  const d = new Date(plan.createdAt);
  if (Number.isNaN(d.getTime())) return null;
  return toDateStr(d);
}

/** 只看重复规则是否匹配该日期（忽略 archived 与计划创建日，用于补卡） */
export function matchesRepeat(plan: Plan, dateStr: string): boolean {
  switch (plan.repeat.type) {
    case 'daily':
      return true;
    case 'workdays': {
      const wd = weekday(dateStr);
      return wd >= 1 && wd <= 5;
    }
    case 'custom':
      return plan.repeat.days.includes(weekday(dateStr));
    default:
      return false;
  }
}

/** 该计划在某天是否应该打卡（忽略 archived，且不早于计划创建日） */
export function isScheduled(plan: Plan, dateStr: string): boolean {
  const created = planCreatedDate(plan);
  if (created && dateStr < created) return false;
  return matchesRepeat(plan, dateStr);
}

/** 当天需要打卡的活跃计划 */
export function plansForDate(data: AppData, dateStr: string): Plan[] {
  return data.plans.filter((p) => !p.archived && isScheduled(p, dateStr));
}

/** 按重复规则列出活跃计划，不限计划创建日（任意过去日期都可补卡 / 月历完成判断） */
export function plansForBackfill(data: AppData, dateStr: string): Plan[] {
  return data.plans.filter((p) => !p.archived && matchesRepeat(p, dateStr));
}

export function isDone(data: AppData, planId: string, dateStr: string): boolean {
  return (data.checkins[planId] ?? []).includes(dateStr);
}

/** 某天应打卡但还没打卡的活跃计划（用于漏打卡提醒 / 补卡） */
export function missedForDate(data: AppData, dateStr: string): Plan[] {
  return plansForDate(data, dateStr).filter((p) => !isDone(data, p.id, dateStr));
}

/** 从今天（或昨天）往回数，该计划连续完成了多少个应打卡日 */
export function planStreak(plan: Plan, checkins: Record<string, string[]>, today: string): number {
  const done = new Set(checkins[plan.id] ?? []);
  let cursor = today;
  // 今天应打卡但未完成时，连续从昨天开始数；否则今天若已打卡则计入
  if (matchesRepeat(plan, today) && !done.has(today)) cursor = addDays(today, -1);
  let count = 0;
  // 不设创建日边界：补卡到计划创建日之前时，连续天数照常延续
  for (let i = 0; i < 3660; i++) {
    if (matchesRepeat(plan, cursor)) {
      if (!done.has(cursor)) break;
      count++;
    }
    cursor = addDays(cursor, -1);
  }
  return count;
}

/** 某月完成天数（去重） */
export function planMonthCount(
  plan: Plan,
  checkins: Record<string, string[]>,
  year: number,
  month: number,
): number {
  const prefix = `${year}-${pad2(month)}-`;
  const dates = new Set(checkins[plan.id] ?? []);
  let count = 0;
  for (const d of dates) if (d.startsWith(prefix)) count++;
  return count;
}

/** 累计打卡天数（去重） */
export function planTotalCount(plan: Plan, checkins: Record<string, string[]>): number {
  return new Set(checkins[plan.id] ?? []).size;
}

export interface DaySummary {
  scheduled: number;
  done: number;
  allDone: boolean;
  partial: boolean;
}

/**
 * 某天整体完成情况：按重复规则统计"当天已存在的计划"，以及创建日晚于该天但当天已补卡的计划；
 * 这样补卡到计划创建日之前时，月历也能显示完成，而当天新建的计划不会拖累历史日期的完成状态。
 */
export function daySummary(data: AppData, dateStr: string): DaySummary {
  const plans = plansForBackfill(data, dateStr).filter(
    (p) => isScheduled(p, dateStr) || isDone(data, p.id, dateStr),
  );
  let done = 0;
  for (const p of plans) {
    if (isDone(data, p.id, dateStr)) done++;
  }
  return {
    scheduled: plans.length,
    done,
    allDone: plans.length > 0 && done === plans.length,
    partial: done > 0 && done < plans.length,
  };
}

/** 首页顶部"连续 N 天"：连续每天至少完成 1 次打卡 */
export function overallStreak(data: AppData, today: string): number {
  const planIds = new Set(data.plans.map((p) => p.id));
  const doneDays = new Set<string>();
  for (const [planId, dates] of Object.entries(data.checkins)) {
    if (!planIds.has(planId)) continue;
    for (const d of dates) doneDays.add(d);
  }
  if (doneDays.size === 0) return 0;
  let cursor = doneDays.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (doneDays.has(cursor) && count < 3660) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

/** 某月"全部完成"的天数（首页月历的"本月 N 天"） */
export function monthDoneDays(data: AppData, year: number, month: number): number {
  const total = daysInMonth(year, month);
  let count = 0;
  for (let d = 1; d <= total; d++) {
    if (daySummary(data, `${year}-${pad2(month)}-${pad2(d)}`).allDone) count++;
  }
  return count;
}

/** 所有计划的打卡记录总数（去重，仅统计现存计划） */
export function totalRecords(data: AppData): number {
  let count = 0;
  for (const p of data.plans) count += planTotalCount(p, data.checkins);
  return count;
}

export interface WeekCell {
  date: string;
  label: string;
  done: boolean;
  isToday: boolean;
  scheduled: boolean;
}

/** 计划列表卡片里的本周 7 天状态 */
export function weekStatus(data: AppData, plan: Plan, today: string): WeekCell[] {
  const labels = ['一', '二', '三', '四', '五', '六', '日'];
  return weekDates(today).map((date, i) => ({
    date,
    label: labels[i],
    done: isDone(data, plan.id, date),
    isToday: date === today,
    scheduled: isScheduled(plan, date),
  }));
}

/** 是否需要提醒备份：有数据且从未备份，或超过 14 天没备份 */
export function needsBackup(data: AppData, today: string): boolean {
  if (data.plans.length === 0) return false;
  if (!data.settings.lastBackupAt) return true;
  const d = new Date(data.settings.lastBackupAt);
  if (Number.isNaN(d.getTime())) return true;
  return diffDays(today, toDateStr(d)) > BACKUP_REMINDER_DAYS;
}

/** 新增/取消某天的打卡，返回是否变为已完成 */
export function toggleCheckin(data: AppData, planId: string, dateStr: string): boolean {
  const list = data.checkins[planId] ?? [];
  const idx = list.indexOf(dateStr);
  if (idx >= 0) {
    list.splice(idx, 1);
    if (list.length === 0) delete data.checkins[planId];
    else data.checkins[planId] = list;
    return false;
  }
  data.checkins[planId] = [...list, dateStr].sort();
  return true;
}

/** 删除计划时同时清理其打卡记录 */
export function removePlan(data: AppData, planId: string): void {
  data.plans = data.plans.filter((p) => p.id !== planId);
  delete data.checkins[planId];
}

/** 重复频率的中文标签 */
export function repeatLabel(plan: Plan): string {
  switch (plan.repeat.type) {
    case 'daily':
      return '每天';
    case 'workdays':
      return '工作日';
    case 'custom': {
      const labels = ['一', '二', '三', '四', '五', '六', '日'];
      const days = [...new Set(plan.repeat.days)].sort((a, b) => a - b);
      if (days.length === 7) return '每天';
      return `每周${days.map((d) => labels[d - 1]).join('、')}`;
    }
    default:
      return '';
  }
}
