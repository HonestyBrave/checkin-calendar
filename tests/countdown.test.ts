import { describe, expect, it } from 'vitest';
import {
  BG_PRESETS,
  countdownStyle,
  dayProgress,
  formatCountdown,
  mixHex,
  normalizeHex,
  paletteFor,
  resolveBg,
  secondsLeft,
} from '../src/core/countdown';

describe('倒计时计算', () => {
  it('secondsLeft 到当日 24:00', () => {
    expect(secondsLeft(new Date(2026, 11, 27, 0, 0, 0))).toBe(86400);
    expect(secondsLeft(new Date(2026, 11, 27, 12, 0, 0))).toBe(43200);
    expect(secondsLeft(new Date(2026, 11, 27, 23, 59, 59))).toBe(1);
    expect(secondsLeft(new Date(2026, 11, 27, 9, 41, 24))).toBe(14 * 3600 + 18 * 60 + 36);
  });

  it('formatCountdown 午夜归零', () => {
    expect(formatCountdown(86400)).toBe('00:00:00');
    expect(formatCountdown(0)).toBe('00:00:00');
    expect(formatCountdown(43200)).toBe('12:00:00');
    expect(formatCountdown(3661)).toBe('01:01:01');
    expect(formatCountdown(86399)).toBe('23:59:59');
  });

  it('dayProgress 已过 + 还剩 = 100，中午 50/50', () => {
    expect(dayProgress(new Date(2026, 11, 27, 12, 0, 0))).toEqual({ pastPct: 50, leftPct: 50 });
    expect(dayProgress(new Date(2026, 11, 27, 0, 0, 0))).toEqual({ pastPct: 0, leftPct: 100 });
    const p = dayProgress(new Date(2026, 11, 27, 23, 59, 59));
    expect(p.pastPct).toBe(100);
    expect(p.leftPct).toBe(0);
    const morning = dayProgress(new Date(2026, 11, 27, 8, 15, 30));
    expect(morning.pastPct + morning.leftPct).toBe(100);
  });
});

describe('背景与配色自适应', () => {
  it('预设色解析 / 默认回退', () => {
    expect(resolveBg('ocean')).toMatchObject({ presetId: 'ocean', name: '深海蓝', from: '#16263F', to: '#0E3A5C' });
    expect(resolveBg(null)).toMatchObject({ presetId: 'forest', name: '墨绿' });
    expect(resolveBg('unknown')).toMatchObject({ presetId: 'forest' });
    expect(BG_PRESETS).toHaveLength(6);
  });

  it('自定义颜色解析与渐变派生', () => {
    const bg = resolveBg('#abc');
    expect(bg.presetId).toBeNull();
    expect(bg.customHex).toBe('#AABBCC');
    expect(bg.from).toBe('#AABBCC');
    expect(bg.to).not.toBe(bg.from);
    expect(resolveBg('#2b2f5e').customHex).toBe('#2B2F5E');
    expect(normalizeHex('nope')).toBeNull();
  });

  it('mixHex 混合颜色', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#FFFFFF');
  });

  it('深色背景用白字，浅色背景用深字', () => {
    const dark = paletteFor(resolveBg('forest'));
    expect(dark.dark).toBe(true);
    expect(dark.text).toBe('#FFFFFF');
    const light = paletteFor(resolveBg('#FFE9A8'));
    expect(light.dark).toBe(false);
    expect(light.text).toBe('#14231B');
    const customDark = paletteFor(resolveBg('#101820'));
    expect(customDark.dark).toBe(true);
  });

  it('countdownStyle 输出全部 CSS 变量', () => {
    const style = countdownStyle('ocean');
    expect(style).toContain('--cd-from:#16263F');
    expect(style).toContain('--cd-to:#0E3A5C');
    expect(style).toContain('--cd-text:#FFFFFF');
    expect(countdownStyle(null)).toContain('--cd-from:#182C23');
  });
});
