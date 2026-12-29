import { describe, expect, it } from 'vitest';
import {
  addDays,
  diffDays,
  formatCN,
  formatDateTime,
  formatFullDateTime,
  formatMonth,
  formatShortDate,
  formatShortDateTime,
  fromDateStr,
  isValidDateStr,
  monthGrid,
  toDateStr,
  todayStr,
  weekDates,
  weekday,
} from '../src/core/date';

describe('date', () => {
  it('toDateStr / fromDateStr 使用本地时间', () => {
    expect(toDateStr(new Date(2026, 11, 27, 23, 59))).toBe('2026-12-27');
    expect(toDateStr(new Date(2026, 0, 5))).toBe('2026-01-05');
    const d = fromDateStr('2026-12-27');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(27);
    expect(todayStr(new Date(2026, 11, 27, 9, 41))).toBe('2026-12-27');
  });

  it('isValidDateStr 拦截不存在的日期', () => {
    expect(isValidDateStr('2026-12-27')).toBe(true);
    expect(isValidDateStr('2026-02-29')).toBe(false);
    expect(isValidDateStr('2024-02-29')).toBe(true);
    expect(isValidDateStr('2026-13-01')).toBe(false);
    expect(isValidDateStr('2026-1-1')).toBe(false);
    expect(isValidDateStr('abc')).toBe(false);
  });

  it('addDays 跨月 / 跨年 / 闰年', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(addDays('2026-12-27', 5)).toBe('2027-01-01');
  });

  it('weekday 周一是 1，周日是 7', () => {
    expect(weekday('2026-12-21')).toBe(1);
    expect(weekday('2026-12-27')).toBe(7);
  });

  it('monthGrid 周一开头并补齐整周', () => {
    const dec = monthGrid(2026, 12);
    expect(dec.length).toBe(35);
    expect(dec[0]).toBeNull();
    expect(dec[1]).toBe('2026-12-01');
    expect(dec[31]).toBe('2026-12-31');
    expect(dec[32]).toBeNull();

    const feb = monthGrid(2026, 2);
    expect(feb.length).toBe(35);
    expect(feb.slice(0, 6).every((c) => c === null)).toBe(true);
    expect(feb[6]).toBe('2026-02-01');
    expect(feb[33]).toBe('2026-02-28');
    expect(feb[34]).toBeNull();
  });

  it('中文格式化', () => {
    expect(formatCN('2026-12-27')).toBe('12月27日 · 周日');
    expect(formatCN('2026-12-21')).toBe('12月21日 · 周一');
    expect(formatMonth(2026, 12)).toBe('2026年12月');
    expect(formatShortDate('2026-12-05')).toBe('12-05');
  });

  it('formatDateTime 相对日期', () => {
    const now = new Date(2026, 11, 27, 22, 0);
    expect(formatDateTime(new Date(2026, 11, 27, 21, 40).toISOString(), now)).toBe('今天 21:40');
    expect(formatDateTime(new Date(2026, 11, 26, 9, 5).toISOString(), now)).toBe('昨天 09:05');
    expect(formatDateTime(new Date(2026, 11, 1, 8, 0).toISOString(), now)).toBe('12-01 08:00');
    expect(formatDateTime(new Date(2025, 11, 1, 8, 0).toISOString(), now)).toBe('2025-12-01 08:00');
    expect(formatDateTime('not-a-date', now)).toBe('—');
  });

  it('formatShortDateTime / formatFullDateTime', () => {
    const iso = new Date(2026, 11, 27, 21, 40).toISOString();
    expect(formatShortDateTime(iso)).toBe('12-27 21:40');
    expect(formatFullDateTime(new Date(2026, 11, 27, 21, 40))).toBe('2026-12-27 21:40');
  });

  it('weekDates 返回所在周的周一到周日', () => {
    expect(weekDates('2026-12-27')).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(weekDates('2026-12-23')[0]).toBe('2026-12-21');
  });

  it('diffDays', () => {
    expect(diffDays('2026-12-27', '2026-12-20')).toBe(7);
    expect(diffDays('2026-12-20', '2026-12-27')).toBe(-7);
  });
});
