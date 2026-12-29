import { formatFullDateTime } from './date';

export interface BackupMailInput {
  to: string;
  code: string;
  at: Date;
  planCount: number;
  recordCount: number;
  streak: number;
  totalDone: number;
  restoreUrl: string;
}

export interface BackupMail {
  subject: string;
  body: string;
  mailto: string;
}

/** 由站点地址生成一键恢复链接 */
export function buildRestoreUrl(baseUrl: string, code: string): string {
  const clean = baseUrl.split('#')[0];
  return `${clean}#import=${code}`;
}

export function buildBackupMail(input: BackupMailInput): BackupMail {
  const { to, code, at, planCount, recordCount, streak, totalDone, restoreUrl } = input;
  const dateStr = formatFullDateTime(at).slice(0, 10);
  const subject = `【打卡日历】数据备份 ${dateStr}`;
  const body = [
    '打卡日历 · 数据备份',
    `备份时间：${formatFullDateTime(at)}`,
    `内容：${planCount} 个计划 · ${recordCount} 条打卡记录`,
    `统计：连续打卡 ${streak} 天 · 累计完成 ${totalDone} 次`,
    '',
    '— — — — — — — — — — — — — —',
    '恢复方法：重装 App 后打开 我的 → 数据恢复，把下面的备份码粘贴进去即可；也可以直接点开下面的「一键恢复链接」。',
    '',
    code,
    '',
    '▶ 一键恢复链接',
    restoreUrl,
    '',
  ].join('\n');
  const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, mailto };
}

/** 备份码/链接的邮件正文摘要（用于复制备份内容） */
export function buildPlainBackupText(input: BackupMailInput): string {
  return buildBackupMail(input).body;
}
