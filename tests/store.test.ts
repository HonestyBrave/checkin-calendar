import { describe, expect, it } from 'vitest';
import {
  createPlan,
  DEFAULT_SETTINGS,
  emptyData,
  loadData,
  normalizeData,
  saveData,
  STORAGE_KEY,
} from '../src/core/store';

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

describe('store', () => {
  it('空存储返回默认数据', () => {
    const d = loadData(fakeStorage());
    expect(d).toEqual({ plans: [], checkins: {}, settings: DEFAULT_SETTINGS });
  });

  it('保存后再读取保持一致', () => {
    const s = fakeStorage();
    const d = emptyData();
    d.settings.backupEmail = 'me@example.com';
    d.plans.push({
      id: 'p1',
      name: '喝水',
      emoji: '💧',
      color: '#35A7F0',
      repeat: { type: 'workdays' },
      createdAt: '2026-12-27T01:00:00.000Z',
      archived: false,
    });
    d.checkins.p1 = ['2026-12-27'];
    saveData(d, s);
    expect(s.map.has(STORAGE_KEY)).toBe(true);
    expect(loadData(s)).toEqual(d);
  });

  it('损坏的 JSON 回退为空数据', () => {
    const s = fakeStorage({ [STORAGE_KEY]: '{oops' });
    expect(loadData(s)).toEqual(emptyData());
  });

  it('缺失字段由默认值补齐', () => {
    const s = fakeStorage({
      [STORAGE_KEY]: JSON.stringify({
        plans: [{ id: 'p1', name: '读书' }],
        checkins: { p1: ['2026-12-27', 'bad', '2026-12-27'], x: 'nope' },
      }),
    });
    const d = loadData(s);
    expect(d.plans[0]).toMatchObject({ id: 'p1', name: '读书', emoji: '📌', color: '#23C580' });
    expect(d.plans[0].repeat).toEqual({ type: 'daily' });
    expect(d.checkins).toEqual({ p1: ['2026-12-27'] });
    expect(d.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('normalizeData 处理非对象输入与重复计划', () => {
    expect(normalizeData(null)).toEqual(emptyData());
    expect(normalizeData('x')).toEqual(emptyData());
    const d = normalizeData({
      plans: [
        { id: 'p1', name: 'A' },
        { id: 'p1', name: 'B' },
      ],
      settings: { showCountdown: false, lastBackupAt: null, countdownBg: '#112233' },
    });
    expect(d.plans).toHaveLength(1);
    expect(d.plans[0].name).toBe('A');
    expect(d.settings.showCountdown).toBe(false);
    expect(d.settings.countdownBg).toBe('#112233');
    expect(d.settings.backupEmail).toBe('');
  });

  it('createPlan 生成唯一 id 并清理首尾空格', () => {
    const a = createPlan({ name: '  阅读  ', emoji: '📖', color: '#23C580', repeat: { type: 'daily' } });
    const b = createPlan({ name: '跑步', emoji: '🏃', color: '#FF9F45', repeat: { type: 'custom', days: [1, 3] } });
    expect(a.name).toBe('阅读');
    expect(a.id).not.toBe(b.id);
    expect(a.archived).toBe(false);
    expect(Number.isNaN(new Date(a.createdAt).getTime())).toBe(false);
    expect(b.repeat).toEqual({ type: 'custom', days: [1, 3] });
  });
});
