import { describe, expect, it } from 'vitest';
import type { AppData, Plan, Repeat } from '../src/core/types';
import {
  daySummary,
  isDone,
  isScheduled,
  missedForDate,
  monthDoneDays,
  overallStreak,
  planMonthCount,
  planStreak,
  planTotalCount,
  plansForDate,
  plansForBackfill,
  removePlan,
  repeatLabel,
  toggleCheckin,
  totalRecords,
  weekStatus,
} from '../src/core/stats';
import { DEFAULT_SETTINGS } from '../src/core/store';

function plan(id: string, repeat: Repeat = { type: 'daily' }, createdAt = '2026-12-01'): Plan {
  return { id, name: `计划 ${id}`, emoji: '📖', color: '#23C580', repeat, createdAt, archived: false };
}

function data(plans: Plan[], checkins: Record<string, string[]> = {}): AppData {
  return { plans, checkins, settings: { ...DEFAULT_SETTINGS } };
}

describe('isScheduled', () => {
  it('每天 / 工作日 / 自定义', () => {
    expect(isScheduled(plan('a'), '2026-12-27')).toBe(true);
    const work = plan('b', { type: 'workdays' });
    expect(isScheduled(work, '2026-12-25')).toBe(true); // 周五
    expect(isScheduled(work, '2026-12-26')).toBe(false); // 周六
    expect(isScheduled(work, '2026-12-27')).toBe(false); // 周日
    const custom = plan('c', { type: 'custom', days: [1, 3, 5] });
    expect(isScheduled(custom, '2026-12-21')).toBe(true); // 周一
    expect(isScheduled(custom, '2026-12-22')).toBe(false); // 周二
    expect(isScheduled(custom, '2026-12-25')).toBe(true); // 周五
  });

  it('创建日期之前不算应打卡', () => {
    const p = plan('a', { type: 'daily' }, '2026-12-27T08:00:00');
    expect(isScheduled(p, '2026-12-26')).toBe(false);
    expect(isScheduled(p, '2026-12-27')).toBe(true);
  });

  it('plansForDate 排除归档计划', () => {
    const archived = { ...plan('b'), archived: true };
    const result = plansForDate(data([plan('a'), archived]), '2026-12-27');
    expect(result.map((p) => p.id)).toEqual(['a']);
  });

  it('plansForBackfill 不限计划创建日，按重复规则列出活跃计划', () => {
    const d = data([
      plan('a', { type: 'daily' }, '2026-12-10'),
      { ...plan('b', { type: 'daily' }), archived: true },
      plan('c', { type: 'workdays' }, '2026-12-10'),
      plan('w', { type: 'custom', days: [1] }, '2026-12-10'),
    ]);
    // 12-03（周四）早于所有计划创建日：daily + workdays 列出
    expect(plansForBackfill(d, '2026-12-03').map((p) => p.id)).toEqual(['a', 'c']);
    // 12-05 周六：只有 daily
    expect(plansForBackfill(d, '2026-12-05').map((p) => p.id)).toEqual(['a']);
    // 12-07 周一：周一自定义计划也列出（虽早于创建日）
    expect(plansForBackfill(d, '2026-12-07').map((p) => p.id)).toEqual(['a', 'c', 'w']);
  });
});

describe('planStreak', () => {
  it('今天已完成，连续天数包含今天', () => {
    const p = plan('a');
    const checkins = { a: ['2026-12-25', '2026-12-26', '2026-12-27'] };
    expect(planStreak(p, checkins, '2026-12-27')).toBe(3);
  });

  it('今天未完成时从昨天往回数', () => {
    const p = plan('a');
    expect(planStreak(p, { a: ['2026-12-25', '2026-12-26'] }, '2026-12-27')).toBe(2);
  });

  it('中间漏一天就断开', () => {
    const p = plan('a');
    expect(planStreak(p, { a: ['2026-12-24', '2026-12-25', '2026-12-27'] }, '2026-12-27')).toBe(1);
    expect(planStreak(p, { a: ['2026-12-24', '2026-12-25'] }, '2026-12-27')).toBe(0);
  });

  it('工作日计划跳过周末', () => {
    const p = plan('b', { type: 'workdays' });
    // 2026-12-27 周日；周五 25、周四 24 已完成 → 连续 2
    expect(planStreak(p, { b: ['2026-12-24', '2026-12-25'] }, '2026-12-27')).toBe(2);
  });

  it('补卡到创建日之前也计入连续天数', () => {
    const p = plan('a', { type: 'daily' }, '2026-12-27');
    // 12-27 当天未打卡，但 12-26 补了卡 → 从昨天往回数 1 天
    expect(planStreak(p, { a: ['2026-12-26'] }, '2026-12-27')).toBe(1);
    // 12-27 和补的 12-26、12-25 连上则连续 3 天（跨过创建日）
    expect(planStreak(p, { a: ['2026-12-25', '2026-12-26', '2026-12-27'] }, '2026-12-27')).toBe(3);
  });

  it('自定义重复只数应打卡日', () => {
    const p = plan('c', { type: 'custom', days: [1, 3, 5] }); // 一三五
    // 2026-12-25 周五、24 周四(不应打卡)、23 周三、21 周一
    const checkins = { c: ['2026-12-21', '2026-12-23', '2026-12-25'] };
    expect(planStreak(p, checkins, '2026-12-27')).toBe(3);
  });
});

describe('月 / 累计统计', () => {
  it('planMonthCount 只数当月并去重', () => {
    const p = plan('a');
    const checkins = { a: ['2026-11-30', '2026-12-01', '2026-12-01', '2026-12-27'] };
    expect(planMonthCount(p, checkins, 2026, 12)).toBe(2);
    expect(planMonthCount(p, checkins, 2026, 11)).toBe(1);
    expect(planMonthCount(p, checkins, 2027, 1)).toBe(0);
  });

  it('planTotalCount 去重', () => {
    const p = plan('a');
    expect(planTotalCount(p, { a: ['2026-12-01', '2026-12-01', '2026-12-02'] })).toBe(2);
    expect(planTotalCount(p, {})).toBe(0);
  });

  it('totalRecords 只统计现存计划', () => {
    const d = data([plan('a'), plan('b')], {
      a: ['2026-12-01', '2026-12-02'],
      b: ['2026-12-01'],
      orphan: ['2026-12-01', '2026-12-02'],
    });
    expect(totalRecords(d)).toBe(3);
  });
});

describe('当日状态', () => {
  it('daySummary 区分全部完成 / 部分完成 / 未安排', () => {
    const d = data([plan('a'), plan('b')], { a: ['2026-12-27'] });
    expect(daySummary(d, '2026-12-27')).toEqual({ scheduled: 2, done: 1, allDone: false, partial: true });
    d.checkins.b = ['2026-12-27'];
    expect(daySummary(d, '2026-12-27')).toEqual({ scheduled: 2, done: 2, allDone: true, partial: false });
    expect(daySummary(d, '2026-12-26')).toEqual({ scheduled: 2, done: 0, allDone: false, partial: false });
    expect(daySummary(data([]), '2026-12-27')).toEqual({ scheduled: 0, done: 0, allDone: false, partial: false });
  });

  it('只看应打卡计划的完成情况', () => {
    const work = plan('w', { type: 'workdays' });
    const d = data([work]);
    expect(daySummary(d, '2026-12-26').scheduled).toBe(0); // 周六
  });

  it('补卡到创建日之前：补了才计入当天完成，新计划不拖累历史日期', () => {
    const d = data([plan('a', { type: 'daily' }, '2026-12-20'), plan('n', { type: 'daily' }, '2026-12-27')]);
    // 12-10 早于所有计划创建日：无计划 → 未安排
    expect(daySummary(d, '2026-12-10')).toEqual({ scheduled: 0, done: 0, allDone: false, partial: false });
    // 给 a 补卡 12-10 后：只统计被补卡的 a → 当天变为全部完成
    d.checkins.a = ['2026-12-10'];
    expect(daySummary(d, '2026-12-10')).toEqual({ scheduled: 1, done: 1, allDone: true, partial: false });
    // 12-26：a 已存在，n 当天才创建不算；a 未打卡 → partial 之外为未完成
    expect(daySummary(d, '2026-12-26')).toEqual({ scheduled: 1, done: 0, allDone: false, partial: false });
    d.checkins.a.push('2026-12-26');
    expect(daySummary(d, '2026-12-26')).toEqual({ scheduled: 1, done: 1, allDone: true, partial: false });
  });

  it('monthDoneDays 统计当月全部完成的天数', () => {
    const d = data([plan('a'), plan('b')], {
      a: ['2026-12-25', '2026-12-26', '2026-12-27'],
      b: ['2026-12-25', '2026-12-27'],
    });
    expect(monthDoneDays(d, 2026, 12)).toBe(2);
  });

  it('overallStreak 连续有打卡的天数', () => {
    const d = data([plan('a')], { a: ['2026-12-25', '2026-12-26', '2026-12-27'] });
    expect(overallStreak(d, '2026-12-27')).toBe(3);
    expect(overallStreak(d, '2026-12-28')).toBe(3);
    expect(overallStreak(data([]), '2026-12-27')).toBe(0);
  });
});

describe('打卡与删除', () => {
  it('toggleCheckin 勾选 / 取消', () => {
    const d = data([plan('a')]);
    expect(toggleCheckin(d, 'a', '2026-12-27')).toBe(true);
    expect(d.checkins.a).toEqual(['2026-12-27']);
    expect(isDone(d, 'a', '2026-12-27')).toBe(true);
    expect(toggleCheckin(d, 'a', '2026-12-27')).toBe(false);
    expect(d.checkins.a).toBeUndefined();
    // 保持日期有序
    toggleCheckin(d, 'a', '2026-12-27');
    toggleCheckin(d, 'a', '2026-12-25');
    expect(d.checkins.a).toEqual(['2026-12-25', '2026-12-27']);
  });

  it('removePlan 同时清理打卡记录', () => {
    const d = data([plan('a'), plan('b')], { a: ['2026-12-27'], b: ['2026-12-27'] });
    removePlan(d, 'a');
    expect(d.plans.map((p) => p.id)).toEqual(['b']);
    expect(d.checkins.a).toBeUndefined();
    expect(d.checkins.b).toEqual(['2026-12-27']);
  });
});

describe('weekStatus / repeatLabel', () => {
  it('本周 7 天的勾选与今天标记', () => {
    const d = data([plan('a')], { a: ['2026-12-21', '2026-12-27'] });
    const cells = weekStatus(d, d.plans[0], '2026-12-27');
    expect(cells.map((c) => c.label)).toEqual(['一', '二', '三', '四', '五', '六', '日']);
    expect(cells[0].done).toBe(true);
    expect(cells[1].done).toBe(false);
    expect(cells[6].isToday).toBe(true);
    expect(cells[6].done).toBe(true);
  });

  it('repeatLabel', () => {
    expect(repeatLabel(plan('a'))).toBe('每天');
    expect(repeatLabel(plan('b', { type: 'workdays' }))).toBe('工作日');
    expect(repeatLabel(plan('c', { type: 'custom', days: [1, 3, 5] }))).toBe('每周一、三、五');
    expect(repeatLabel(plan('d', { type: 'custom', days: [1, 2, 3, 4, 5, 6, 7] }))).toBe('每天');
  });
});

describe('补卡', () => {
  it('missedForDate 只包含当天应打卡且未完成的活跃计划', () => {
    const daily = plan('a');
    const work = plan('w', { type: 'workdays' });
    const archived: Plan = { ...plan('x'), archived: true };
    const late = plan('late', { type: 'daily' }, '2026-12-27');
    const d = data([daily, work, archived, late], { a: ['2026-12-26'] });
    // 2026-12-26 周六：work 不用打卡，late 还没创建，archived 不算，daily 已打卡
    expect(missedForDate(d, '2026-12-26')).toEqual([]);
    // 2026-12-27 周日：daily 与 late 应打卡且未完成
    expect(missedForDate(d, '2026-12-27').map((p) => p.id)).toEqual(['a', 'late']);
  });

  it('补卡过去日期可恢复连续天数，取消后断开', () => {
    const p = plan('a');
    const d = data([p], { a: ['2026-12-25'] });
    expect(planStreak(p, d.checkins, '2026-12-26')).toBe(1);
    expect(toggleCheckin(d, 'a', '2026-12-26')).toBe(true);
    expect(planStreak(p, d.checkins, '2026-12-26')).toBe(2);
    expect(toggleCheckin(d, 'a', '2026-12-26')).toBe(false);
    expect(planStreak(p, d.checkins, '2026-12-26')).toBe(1);
  });
});
