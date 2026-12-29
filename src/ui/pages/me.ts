import { diffDays, formatDateTime, todayStr, toDateStr } from '../../core/date';
import { BACKUP_REMINDER_DAYS, overallStreak, totalRecords } from '../../core/stats';
import { buildPayload, encodeBackup, summarizeBackup } from '../../core/backup';
import { buildBackupMail, buildRestoreUrl } from '../../core/email';
import { BG_PRESETS, resolveBg } from '../../core/countdown';
import { APP_VERSION, REPO_URL } from '../../config';
import { appData } from '../state';
import { tabbarHtml } from '../components/tabbar';
import { openModal } from '../components/modal';
import { showToast } from '../components/toast';
import {
  iconChevron,
  iconCopy,
  iconDownload,
  iconFile,
  iconMail,
  iconPalette,
  iconRestore,
} from '../icons';
import { esc } from '../dom';
import type { AppContext } from './types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validEmail(v: string): boolean {
  return EMAIL_RE.test(v);
}

export function mountMe(root: HTMLElement, ctx: AppContext): void {
  let cachedCode: string | null = null;

  function refreshCode(): void {
    const payload = buildPayload(appData);
    encodeBackup(payload)
      .then((code) => {
        cachedCode = code;
      })
      .catch(() => {
        cachedCode = null;
      });
  }

  function stateInfo(): {
    timeText: string;
    plans: number;
    records: number;
    pillText: string;
    warn: boolean;
  } {
    const today = todayStr();
    const plans = appData.plans.length;
    const records = totalRecords(appData);
    const last = appData.settings.lastBackupAt;
    const lastDate = last ? new Date(last) : null;
    const hasLast = !!last && !!lastDate && !Number.isNaN(lastDate.getTime());

    if (!hasLast) {
      return {
        timeText: '尚未备份',
        plans,
        records,
        pillText: plans === 0 ? '暂无数据' : '未备份',
        warn: plans > 0,
      };
    }
    const days = diffDays(today, toDateStr(lastDate));
    const overdue = days > BACKUP_REMINDER_DAYS;
    return {
      timeText: formatDateTime(last),
      plans,
      records,
      pillText: overdue ? `已超 ${BACKUP_REMINDER_DAYS} 天` : '已是最新',
      warn: overdue,
    };
  }

  function pageHtml(): string {
    const s = stateInfo();
    const email = appData.settings.backupEmail;
    const bg = resolveBg(appData.settings.countdownBg);
    const bgLabel = bg.customHex ? `自定义 ${bg.customHex}` : bg.name;
    const dots = BG_PRESETS.slice(0, 4)
      .map(
        (p) =>
          `<i class="${bg.presetId === p.id ? 'on' : ''}" style="background:linear-gradient(132deg,${p.from},${p.to})"></i>`,
      )
      .join('');

    return `
  <div class="page has-tabbar">
    <div class="pg-head">
      <span class="date-label">数据只保存在这台手机上</span>
      <div class="title">我的</div>
    </div>

    <div class="pg-card">
      <div class="backup-top">
        <div>
          <div class="bt-label">上次备份</div>
          <div class="bt-time">${s.timeText}</div>
          <div class="bt-sub">${s.plans} 个计划 · ${s.records} 条打卡记录</div>
        </div>
        <span class="state-pill${s.warn ? ' warn' : ''}">${s.pillText}</span>
      </div>
      <button class="btn-primary" type="button" data-action="mail">${iconMail}<span>备份到邮箱</span></button>
      <div class="btn-row">
        <button class="btn-ghost" type="button" data-action="export">${iconDownload}<span>导出 .json</span></button>
        <button class="btn-ghost" type="button" data-action="copy">${iconCopy}<span>复制备份码</span></button>
      </div>
      <div class="kv-row">
        <div class="k">备份邮箱<small>备份邮件发到这个地址</small></div>
        <div class="v">${email ? esc(email) : '未设置'}<em data-action="edit-email" role="button" tabindex="0">${email ? '修改' : '设置'}</em></div>
      </div>
    </div>

    <div class="pg-card" style="padding-bottom:8px">
      <a class="link-row" href="#/restore">
        <span class="lr-ico">${iconRestore}</span>
        <span class="lr-body">
          <span class="lr-title">从备份码 / 邮件恢复</span>
          <span class="lr-sub">粘贴备份码或整封备份邮件</span>
        </span>
        <span class="lr-chev">${iconChevron}</span>
      </a>
      <a class="link-row" href="#/restore/file">
        <span class="lr-ico">${iconFile}</span>
        <span class="lr-body">
          <span class="lr-title">从备份文件恢复</span>
          <span class="lr-sub">选择之前导出的 .json 文件</span>
        </span>
        <span class="lr-chev">${iconChevron}</span>
      </a>
    </div>

    <div class="pg-card" style="padding-bottom:8px">
      <a class="link-row" href="#/me/countdown-bg">
        <span class="lr-ico">${iconPalette}</span>
        <span class="lr-body">
          <span class="lr-title">倒计时卡片背景</span>
          <span class="lr-sub">当前：${esc(bgLabel)}</span>
        </span>
        <span class="color-dots">${dots}</span>
        <span class="lr-chev">${iconChevron}</span>
      </a>
    </div>

    <div class="pg-card">
      <div class="about-row"><span class="a-k">版本</span><span class="a-v">v${APP_VERSION} · PWA 离线可用</span></div>
      <div class="about-row"><span class="a-k">开源仓库</span><a class="a-v" href="${REPO_URL}" target="_blank" rel="noopener">github.com ↗</a></div>
      <div class="about-row"><span class="a-k">隐私</span><span class="a-v">无账号 · 无服务器 · 数据不上传</span></div>
    </div>
  </div>
  ${tabbarHtml('me')}`;
  }

  function openEmailEditor(afterSave?: () => void): void {
    openModal({
      title: '备份邮箱',
      body: '备份邮件会发送到这个邮箱，以后换手机或重装时用它找回数据。',
      input: {
        value: appData.settings.backupEmail,
        placeholder: 'name@example.com',
        type: 'email',
        maxlength: 80,
        inputmode: 'email',
      },
      confirmText: '保存',
      onConfirm: (value) => {
        const v = value.trim();
        if (!v) {
          showToast('请填写邮箱地址');
          return false;
        }
        if (!validEmail(v)) {
          showToast('邮箱格式不正确');
          return false;
        }
        appData.settings.backupEmail = v;
        ctx.save();
        paint();
        afterSave?.();
        return true;
      },
    });
  }

  async function composeMail(): Promise<void> {
    const email = appData.settings.backupEmail.trim();
    if (!email) {
      openEmailEditor(() => void composeMail());
      return;
    }
    if (!validEmail(email)) {
      showToast('备份邮箱格式不正确，请修改');
      openEmailEditor(() => void composeMail());
      return;
    }
    try {
      const at = new Date();
      const payload = buildPayload(appData, at);
      const code = await encodeBackup(payload);
      const summary = summarizeBackup(payload);
      const url = buildRestoreUrl(location.origin + location.pathname, code);
      const mail = buildBackupMail({
        to: email,
        code,
        at,
        planCount: summary.planCount,
        recordCount: summary.recordCount,
        streak: overallStreak(appData, todayStr(at)),
        totalDone: summary.recordCount,
        restoreUrl: url,
      });

      const a = document.createElement('a');
      a.href = mail.mailto;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();

      openModal({
        title: '已打开邮件 App',
        body: `收件人：${email}\n请点击邮件里的「发送」完成备份，发出后点下面的按钮。`,
        confirmText: '我已发送',
        cancelText: '稍后再说',
        onConfirm: () => {
          appData.settings.lastBackupAt = new Date().toISOString();
          ctx.save();
          paint();
          showToast('备份完成，已记录备份时间');
        },
        onCancel: () => showToast('别忘了在邮件里点发送哦'),
      });
    } catch {
      showToast('生成备份失败，请改用「导出 .json 文件」');
    }
  }

  function exportJson(): void {
    const payload = buildPayload(appData);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `checkin-backup-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);

    appData.settings.lastBackupAt = new Date().toISOString();
    ctx.save();
    paint();
    showToast('已导出备份文件');
  }

  async function writeClipboard(text: string): Promise<void> {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch {
        // 继续尝试降级方案
      }
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    if (!ok) throw new Error('copy failed');
  }

  async function copyCode(): Promise<void> {
    try {
      let code = cachedCode;
      if (!code) {
        code = await encodeBackup(buildPayload(appData));
        cachedCode = code;
      }
      await writeClipboard(code);
      showToast(`已复制备份码（${code.length} 个字符）`);
      // 下一次点击使用新的备份时间
      encodeBackup(buildPayload(appData))
        .then((c) => {
          cachedCode = c;
        })
        .catch(() => {});
    } catch {
      showToast('复制失败，请改用「导出 .json 文件」');
    }
  }

  function paint(): void {
    root.innerHTML = pageHtml();
    refreshCode();

    root.querySelector('[data-action="mail"]')?.addEventListener('click', () => void composeMail());
    root.querySelector('[data-action="export"]')?.addEventListener('click', exportJson);
    root.querySelector('[data-action="copy"]')?.addEventListener('click', () => void copyCode());
    root.querySelector('[data-action="edit-email"]')?.addEventListener('click', () => openEmailEditor());
  }

  paint();
}
