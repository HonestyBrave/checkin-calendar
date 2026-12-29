import { formatShortDate, formatShortDateTime } from '../../core/date';
import { totalRecords } from '../../core/stats';
import { applyMerge, applyOverwrite, parseBackupText, summarizeBackup } from '../../core/backup';
import type { BackupPayload, RestoreMode } from '../../core/types';
import { appData } from '../state';
import { takePendingImport } from '../importState';
import { openModal } from '../components/modal';
import { showToast } from '../components/toast';
import { esc } from '../dom';
import type { AppContext, Cleanup, RestoreParams } from './types';

type Summary = ReturnType<typeof summarizeBackup>;

export function mountRestore(root: HTMLElement, ctx: AppContext, params: RestoreParams): Cleanup {
  const prefill = takePendingImport();
  let text = prefill ?? '';
  let payload: BackupPayload | null = null;
  let summary: Summary | null = null;
  let error = '';
  let parsing = false;
  let mode: RestoreMode = 'overwrite';
  let parseSeq = 0;
  let parseTimer: number | undefined;

  root.innerHTML = `
  <div class="page">
    <div class="navbar">
      <button class="nav-circle" type="button" data-action="back" aria-label="返回">‹</button>
      <div class="nb-title">数据恢复</div>
      <div class="spacer"></div>
    </div>
    <div class="restore-hint">把备份邮件里的「备份码」粘贴到下面，或直接点开邮件里的一键恢复链接；也可以选择之前导出的 .json 备份文件。</div>
    <div class="paste-box" id="pasteBox">
      <div class="pb-top">
        <span class="pb-tag" id="pbTag">等待粘贴</span>
        <button class="pb-clear" type="button" data-action="clear">清空</button>
      </div>
      <textarea class="paste-code" id="codeInput" placeholder="在这里粘贴备份码（RJ1:...），或整封备份邮件内容" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>
    </div>
    <div class="paste-actions">
      <button class="btn-ghost" type="button" data-action="paste" id="pasteBtn">粘贴备份码</button>
      <button class="btn-ghost" type="button" data-action="file">选择 .json 文件</button>
    </div>
    <div id="restoreDyn"></div>
    <button class="restore-file" type="button" data-action="file">或 <em>从 .json 文件恢复</em></button>
    <input type="file" id="fileInput" accept=".json,.txt,application/json,text/plain" hidden />
  </div>`;

  const codeInput = root.querySelector<HTMLTextAreaElement>('#codeInput')!;
  const pasteBox = root.querySelector<HTMLElement>('#pasteBox')!;
  const pbTag = root.querySelector<HTMLElement>('#pbTag')!;
  const pasteBtn = root.querySelector<HTMLButtonElement>('#pasteBtn')!;
  const dyn = root.querySelector<HTMLElement>('#restoreDyn')!;
  const fileInput = root.querySelector<HTMLInputElement>('#fileInput')!;

  function renderDyn(): void {
    pasteBtn.textContent = text ? '重新粘贴' : '粘贴备份码';
    pasteBox.classList.toggle('error', !!error);
    if (error) {
      pbTag.className = 'pb-tag err';
      pbTag.textContent = '✕ 无法识别';
    } else if (parsing) {
      pbTag.className = 'pb-tag warn';
      pbTag.textContent = '正在校验…';
    } else if (payload) {
      pbTag.className = 'pb-tag';
      pbTag.textContent = '✓ 校验通过';
    } else {
      pbTag.className = 'pb-tag warn';
      pbTag.textContent = '等待粘贴';
    }

    let html = '';
    if (error) {
      html += `<div class="err-card">${esc(error)}</div>`;
    }
    if (payload && summary) {
      const range =
        summary.firstDate && summary.lastDate
          ? summary.firstDate === summary.lastDate
            ? formatShortDate(summary.firstDate)
            : `${formatShortDate(summary.firstDate)} ~ ${formatShortDate(summary.lastDate)}`
          : '—';
      html += `
      <div class="preview-card">
        <div class="pv-head">
          <span class="pv-check">✓</span>
          <span class="pv-title">识别到 1 份有效备份</span>
          <span class="pv-ok">校验通过</span>
        </div>
        <div class="pv-grid">
          <div><b>${formatShortDateTime(summary.at)}</b><span>备份时间</span></div>
          <div><b>${summary.planCount} · ${summary.recordCount}</b><span>计划 / 记录</span></div>
          <div><b>${range}</b><span>日期范围</span></div>
        </div>
      </div>
      <div class="mode-label">导入方式</div>
      <div class="seg" id="modeSeg">
        <button type="button" data-mode="overwrite" class="${mode === 'overwrite' ? 'on' : ''}">覆盖导入</button>
        <button type="button" data-mode="merge" class="${mode === 'merge' ? 'on' : ''}">合并导入</button>
      </div>
      <div class="mode-hint">${
        mode === 'overwrite'
          ? '覆盖导入：清空本机现有数据，完全还原为备份内容。'
          : '合并导入：保留本机数据，重复的计划与打卡记录会自动去重。'
      }</div>
      <button class="restore-cta" type="button" data-action="restore">恢复数据（${summary.recordCount} 条记录）</button>`;
    } else {
      html += '<button class="restore-cta" type="button" disabled>恢复数据</button>';
    }
    dyn.innerHTML = html;
  }

  async function parseNow(): Promise<void> {
    const seq = ++parseSeq;
    const value = text.trim();
    if (!value) {
      payload = null;
      summary = null;
      error = '';
      parsing = false;
      renderDyn();
      return;
    }
    parsing = true;
    payload = null;
    summary = null;
    error = '';
    renderDyn();
    try {
      const p = await parseBackupText(value);
      if (seq !== parseSeq) return;
      payload = p;
      summary = summarizeBackup(p);
      error = '';
      parsing = false;
    } catch (err) {
      if (seq !== parseSeq) return;
      payload = null;
      summary = null;
      parsing = false;
      error = err instanceof Error ? err.message : '备份内容无法识别';
    }
    renderDyn();
  }

  function setText(value: string): void {
    text = value;
    codeInput.value = value;
    if (parseTimer) window.clearTimeout(parseTimer);
    void parseNow();
  }

  codeInput.addEventListener('input', () => {
    text = codeInput.value;
    if (parseTimer) window.clearTimeout(parseTimer);
    payload = null;
    summary = null;
    error = '';
    parsing = text.trim().length > 0;
    renderDyn();
    parseTimer = window.setTimeout(() => void parseNow(), 450);
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    file
      .text()
      .then((content) => setText(content))
      .catch(() => {
        payload = null;
        summary = null;
        parsing = false;
        error = '读取文件失败，请重试';
        renderDyn();
      });
  });

  async function handlePaste(): Promise<void> {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        throw new Error('clipboard unavailable');
      }
      const content = await navigator.clipboard.readText();
      if (!content.trim()) {
        showToast('剪贴板是空的');
        return;
      }
      setText(content);
    } catch {
      codeInput.focus();
      showToast('无法读取剪贴板，请长按输入框手动粘贴');
    }
  }

  function applyAndExit(): void {
    if (!payload || !summary) return;
    const next = mode === 'merge' ? applyMerge(appData, payload) : applyOverwrite(appData, payload);
    appData.plans = next.plans;
    appData.checkins = next.checkins;
    ctx.save();
    showToast(`已恢复 ${summary.recordCount} 条打卡记录`);
    ctx.navigate('#/today');
  }

  function handleRestore(): void {
    if (!payload || !summary) return;
    if (mode === 'overwrite') {
      openModal({
        title: '覆盖导入',
        body: `将清空本机现有的 ${appData.plans.length} 个计划和 ${totalRecords(appData)} 条记录，并还原为备份内容，确定继续吗？`,
        confirmText: '覆盖恢复',
        cancelText: '取消',
        danger: true,
        onConfirm: applyAndExit,
      });
    } else {
      applyAndExit();
    }
  }

  root.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action],[data-mode]');
    if (!target) return;

    const m = target.dataset.mode;
    if (m === 'overwrite' || m === 'merge') {
      mode = m;
      renderDyn();
      return;
    }

    switch (target.dataset.action) {
      case 'back':
        ctx.navigate('#/me');
        break;
      case 'clear':
        setText('');
        break;
      case 'paste':
        void handlePaste();
        break;
      case 'file':
        fileInput.click();
        break;
      case 'restore':
        handleRestore();
        break;
      default:
        break;
    }
  });

  if (prefill) {
    codeInput.value = prefill;
    void parseNow();
  } else {
    renderDyn();
  }

  if (params.autoFile) {
    window.setTimeout(() => {
      showToast('请选择之前导出的 .json 备份文件');
      fileInput.click();
    }, 200);
  }

  return () => {
    if (parseTimer) window.clearTimeout(parseTimer);
  };
}
