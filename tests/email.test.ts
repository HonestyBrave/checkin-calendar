import { describe, expect, it } from 'vitest';
import { buildBackupMail, buildPlainBackupText, buildRestoreUrl } from '../src/core/email';

const at = new Date(2026, 11, 27, 21, 40);

describe('email', () => {
  it('buildRestoreUrl 生成一键恢复链接', () => {
    expect(buildRestoreUrl('https://me.github.io/checkin/', 'RJ1:abc')).toBe(
      'https://me.github.io/checkin/#import=RJ1:abc',
    );
    expect(buildRestoreUrl('https://me.github.io/checkin/#/today', 'RJ1:abc')).toBe(
      'https://me.github.io/checkin/#import=RJ1:abc',
    );
  });

  it('buildBackupMail 主题与正文符合设计', () => {
    const mail = buildBackupMail({
      to: 'me@example.com',
      code: 'RJ1:abc_DEF-123',
      at,
      planCount: 3,
      recordCount: 42,
      streak: 6,
      totalDone: 42,
      restoreUrl: 'https://me.github.io/checkin/#import=RJ1:abc_DEF-123',
    });
    expect(mail.subject).toBe('【打卡日历】数据备份 2026-12-27');
    expect(mail.body).toContain('备份时间：2026-12-27 21:40');
    expect(mail.body).toContain('内容：3 个计划 · 42 条打卡记录');
    expect(mail.body).toContain('统计：连续打卡 6 天 · 累计完成 42 次');
    expect(mail.body).toContain('RJ1:abc_DEF-123');
    expect(mail.body).toContain('https://me.github.io/checkin/#import=RJ1:abc_DEF-123');
    expect(mail.body).toContain('一键恢复链接');
  });

  it('mailto 参数正确编码', () => {
    const mail = buildBackupMail({
      to: 'me@example.com',
      code: 'RJ1:xyz',
      at,
      planCount: 1,
      recordCount: 2,
      streak: 1,
      totalDone: 2,
      restoreUrl: 'https://me.github.io/checkin/#import=RJ1:xyz',
    });
    expect(mail.mailto.startsWith('mailto:me%40example.com?subject=')).toBe(true);
    const query = mail.mailto.split('?')[1];
    const params = new URLSearchParams(query);
    expect(params.get('subject')).toBe(mail.subject);
    expect(params.get('body')).toBe(mail.body);
    expect(params.get('body')).toContain('RJ1:xyz');
  });

  it('buildPlainBackupText 与邮件正文一致', () => {
    const input = {
      to: 'me@example.com',
      code: 'RJ1:xyz',
      at,
      planCount: 1,
      recordCount: 2,
      streak: 1,
      totalDone: 2,
      restoreUrl: 'https://me.github.io/checkin/#import=RJ1:xyz',
    };
    expect(buildPlainBackupText(input)).toBe(buildBackupMail(input).body);
  });
});
