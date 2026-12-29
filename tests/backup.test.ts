import { describe, expect, it } from 'vitest';
import type { AppData, BackupPayload } from '../src/core/types';
import {
  applyMerge,
  applyOverwrite,
  applyRestore,
  base64UrlToBytes,
  buildPayload,
  bytesToBase64Url,
  decodeBackup,
  encodeBackup,
  extractCode,
  parseBackupJson,
  parseBackupText,
  PREFIX_DEFLATE,
  PREFIX_PLAIN,
  summarizeBackup,
  validatePayload,
} from '../src/core/backup';
import { DEFAULT_SETTINGS } from '../src/core/store';

function samplePayload(): BackupPayload {
  return {
    v: 1,
    at: new Date(2026, 11, 27, 21, 40).toISOString(),
    plans: [
      {
        id: 'p1',
        name: '阅读 20 分钟',
        emoji: '📖',
        color: '#23C580',
        repeat: { type: 'daily' },
        createdAt: '2026-12-01T00:00:00.000Z',
        archived: false,
      },
      {
        id: 'p2',
        name: '晨跑 2 公里',
        emoji: '🏃',
        color: '#FF9F45',
        repeat: { type: 'custom', days: [1, 3, 5] },
        createdAt: '2026-12-02T00:00:00.000Z',
        archived: false,
      },
    ],
    checkins: {
      p1: ['2026-12-01', '2026-12-02', '2026-12-27'],
      p2: ['2026-12-02', '2026-12-27'],
    },
  };
}

function localData(): AppData {
  return {
    plans: [
      {
        id: 'p1',
        name: '本机阅读',
        emoji: '📖',
        color: '#23C580',
        repeat: { type: 'daily' },
        createdAt: '2026-12-01',
        archived: false,
      },
    ],
    checkins: { p1: ['2026-12-25', '2026-12-27'] },
    settings: { ...DEFAULT_SETTINGS, backupEmail: 'me@example.com', countdownBg: 'ocean' },
  };
}

describe('备份码编解码', () => {
  it('RJ1 压缩往返一致', async () => {
    const payload = samplePayload();
    const code = await encodeBackup(payload);
    expect(code.startsWith(PREFIX_DEFLATE)).toBe(true);
    const decoded = await decodeBackup(code);
    expect(decoded).toEqual(payload);
  });

  it('RJ0 明文备份码也能解码', async () => {
    const payload = samplePayload();
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const code = PREFIX_PLAIN + bytesToBase64Url(bytes);
    const decoded = await decodeBackup(code);
    expect(decoded).toEqual(payload);
  });

  it('base64url 编解码往返', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255, 63, 64]);
    const text = bytesToBase64Url(bytes);
    expect(text).not.toMatch(/[+/=]/);
    expect(Array.from(base64UrlToBytes(text))).toEqual(Array.from(bytes));
    expect(() => base64UrlToBytes('ab$c')).toThrow();
  });

  it('extractCode 能从整封备份邮件文本中提取', () => {
    const code = 'RJ1:abc_DEF-123';
    const mail = `打卡日历 · 数据备份\n\n恢复方法：...\n${code}\n\n▶ 一键恢复链接`;
    expect(extractCode(mail)).toBe(code);
    expect(extractCode(`${code}\n--- 备份码结束 ---`)).toBe(code);
    expect(extractCode('RJ1:abc_DEF-1234567890XYZ\nwrappedTail12345')).toBe('RJ1:abc_DEF-1234567890XYZwrappedTail12345');
    expect(extractCode(code)).toBe(code);
    expect(extractCode('没有任何备份码')).toBeNull();
  });

  it('非法内容抛出中文错误', async () => {
    await expect(decodeBackup('')).rejects.toThrow('没有找到有效的备份码');
    await expect(decodeBackup('hello')).rejects.toThrow('没有找到有效的备份码');
    await expect(decodeBackup('RJ1:!!!')).rejects.toThrow('没有找到有效的备份码');
    await expect(decodeBackup('RJ1:abc')).rejects.toThrow('备份码解压失败');
    await expect(decodeBackup('RJ0:###')).rejects.toThrow('没有找到有效的备份码');
    await expect(decodeBackup('RJ0:aaaaa')).rejects.toThrow('格式不正确');
  });

  it('版本不匹配会被拒绝', async () => {
    const bad = { ...samplePayload(), v: 2 };
    const bytes = new TextEncoder().encode(JSON.stringify(bad));
    await expect(decodeBackup(PREFIX_PLAIN + bytesToBase64Url(bytes))).rejects.toThrow('不支持的备份版本');
  });
});

describe('validatePayload', () => {
  it('规整字段并过滤非法记录', () => {
    const raw = {
      v: 1,
      at: '2026-12-27T13:40:00.000Z',
      plans: [
        { id: 'p1', name: '喝水', emoji: '', color: '', repeat: 'daily', createdAt: '', archived: 'yes' },
        { id: 'p1', name: '重复 id 被忽略' },
        { id: '', name: '无效' },
        null,
      ],
      checkins: { p1: ['2026-12-27', 'bad-date', '2026-12-27', 123] },
    };
    const p = validatePayload(raw);
    expect(p.plans).toHaveLength(1);
    expect(p.plans[0].emoji).toBe('📌');
    expect(p.plans[0].color).toBe('#23C580');
    expect(p.plans[0].repeat).toEqual({ type: 'daily' });
    expect(p.plans[0].archived).toBe(false);
    expect(p.checkins.p1).toEqual(['2026-12-27']);
  });

  it('缺少必要字段时报错', () => {
    expect(() => validatePayload(null)).toThrow('格式不正确');
    expect(() => validatePayload({ v: 1, at: '', plans: [], checkins: {} })).toThrow('时间');
    expect(() => validatePayload({ v: 1, at: 'x', plans: 'no', checkins: {} })).toThrow('计划');
    expect(() => validatePayload({ v: 1, at: 'x', plans: [], checkins: [] })).toThrow('打卡记录');
  });

  it('custom 重复的非法星期会被过滤', () => {
    const p = validatePayload({
      v: 1,
      at: '2026-12-27T13:40:00.000Z',
      plans: [{ id: 'a', name: 'x', repeat: { type: 'custom', days: [0, 1, 8, 3, 3, 1.5, '2'] } }],
      checkins: {},
    });
    expect(p.plans[0].repeat).toEqual({ type: 'custom', days: [1, 3] });
  });
});

describe('summarizeBackup', () => {
  it('统计计划数、记录数和日期范围', () => {
    const s = summarizeBackup(samplePayload());
    expect(s.planCount).toBe(2);
    expect(s.recordCount).toBe(5);
    expect(s.firstDate).toBe('2026-12-01');
    expect(s.lastDate).toBe('2026-12-27');
    expect(s.at).toBe(samplePayload().at);
  });

  it('空记录时范围为 null', () => {
    const s = summarizeBackup({ v: 1, at: 'x', plans: [], checkins: {} });
    expect(s.recordCount).toBe(0);
    expect(s.firstDate).toBeNull();
    expect(s.lastDate).toBeNull();
  });
});

describe('buildPayload', () => {
  it('过滤孤儿记录并克隆数据', () => {
    const data = localData();
    data.checkins.orphan = ['2026-12-20'];
    const payload = buildPayload(data, new Date(2026, 11, 27, 21, 40));
    expect(payload.v).toBe(1);
    expect(payload.at).toBe(new Date(2026, 11, 27, 21, 40).toISOString());
    expect(payload.checkins.orphan).toBeUndefined();
    expect(payload.checkins.p1).toEqual(['2026-12-25', '2026-12-27']);
  });
});

describe('恢复：覆盖 / 合并', () => {
  it('覆盖导入清空本机计划与记录，保留本机设置', () => {
    const local = localData();
    const incoming = samplePayload();
    const result = applyOverwrite(local, incoming);
    expect(result.plans.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(result.plans[0].name).toBe('阅读 20 分钟');
    expect(result.checkins).toEqual(incoming.checkins);
    expect(result.settings.backupEmail).toBe('me@example.com');
    expect(result.settings.countdownBg).toBe('ocean');
    // 不共享引用
    result.plans[0].name = '改了';
    expect(incoming.plans[0].name).toBe('阅读 20 分钟');
  });

  it('合并导入按计划 id 与日期去重，保留本机原有数据', () => {
    const local = localData();
    const result = applyMerge(local, samplePayload());
    expect(result.plans.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(result.plans[0].name).toBe('本机阅读');
    expect(result.checkins.p1).toEqual(['2026-12-01', '2026-12-02', '2026-12-25', '2026-12-27']);
    expect(result.checkins.p2).toEqual(['2026-12-02', '2026-12-27']);
    expect(local.checkins.p1).toEqual(['2026-12-25', '2026-12-27']);
  });

  it('applyRestore 按模式分发', () => {
    const local = localData();
    expect(applyRestore(local, samplePayload(), 'merge').checkins.p1).toHaveLength(4);
    expect(applyRestore(local, samplePayload(), 'overwrite').checkins.p1).toHaveLength(3);
  });
});

describe('文件与文本解析', () => {
  it('parseBackupJson 解析 .json 备份', () => {
    const payload = samplePayload();
    expect(parseBackupJson(JSON.stringify(payload))).toEqual(payload);
    expect(() => parseBackupJson('{bad')).toThrow('JSON 解析失败');
  });

  it('parseBackupText 同时接受备份码和 JSON', async () => {
    const payload = samplePayload();
    const code = await encodeBackup(payload);
    expect(await parseBackupText(`  ${code}\n`)).toEqual(payload);
    expect(await parseBackupText(JSON.stringify(payload))).toEqual(payload);
    await expect(parseBackupText('   ')).rejects.toThrow('内容为空');
  });
});
