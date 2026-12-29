import {
  BG_PRESETS,
  CUSTOM_FALLBACK_HEX,
  countdownStyle,
  dayProgress,
  formatCountdown,
  resolveBg,
  secondsLeft,
} from '../../core/countdown';
import { appData } from '../state';
import { showToast } from '../components/toast';
import type { AppContext, Cleanup } from './types';

function countdownHtml(now: Date, bg: string): string {
  const p = dayProgress(now);
  return `
  <div class="countdown" style="${countdownStyle(bg)}">
    <div class="cd-left">
      <div class="cd-label">距离今天结束</div>
      <div class="cd-bar"><i style="--cd-left:${p.leftPct}%"></i></div>
      <div class="cd-foot">今天已过 ${p.pastPct}% · 还剩 ${p.leftPct}%</div>
    </div>
    <div class="cd-right">
      <div class="cd-time">${formatCountdown(secondsLeft(now))}</div>
    </div>
  </div>`;
}

export function mountBg(root: HTMLElement, ctx: AppContext): Cleanup {
  function pageHtml(): string {
    const now = new Date();
    const bgValue = appData.settings.countdownBg;
    const bg = resolveBg(bgValue);
    const customValue = bg.customHex ?? CUSTOM_FALLBACK_HEX;

    return `
  <div class="page has-cta">
    <div class="navbar">
      <button class="nav-circle" type="button" data-action="back" aria-label="返回">‹</button>
      <div class="nb-title">倒计时背景</div>
      <div class="spacer"></div>
    </div>

    <div class="pv-label"><b>实时预览</b><span>文字与进度条自动适配</span></div>
    <div class="pv-zoom" id="pvZoom">${countdownHtml(now, bgValue)}</div>

    <div class="bg-sec">
      <b>选择背景色</b>
      <button type="button" data-action="reset">恢复默认</button>
    </div>
    <div class="bg-grid">
      ${BG_PRESETS.map(
        (p) => `
        <button class="bg-opt${bg.presetId === p.id ? ' on' : ''}" type="button" data-bg="${p.id}">
          <i style="background:linear-gradient(132deg,${p.from},${p.to})"></i>
          <span>${p.name}</span>
        </button>`,
      ).join('')}
    </div>

    <label class="custom-row" for="customColor">
      <i class="rainbow"></i>
      <span class="lr-body">
        <span class="lr-title">自定义颜色</span>
        <span class="lr-sub">任意取色，自动适配文字与进度条</span>
      </span>
      <span class="hex-chip">${customValue}</span>
      <input id="customColor" type="color" value="${customValue}" aria-label="选择自定义背景颜色" />
    </label>

    <div class="bg-tip">背景色只影响首页的倒计时卡片；进度条始终是「已经过去的时间为空、还没过的时间填色」。</div>

    <button class="cta" type="button" data-action="done">完成</button>
  </div>`;
  }

  function paint(): void {
    root.innerHTML = pageHtml();

    root.querySelector('[data-action="back"]')?.addEventListener('click', () => ctx.navigate('#/me'));
    root.querySelector('[data-action="done"]')?.addEventListener('click', () => ctx.navigate('#/me'));
    root.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
      appData.settings.countdownBg = 'forest';
      ctx.save();
      paint();
      showToast('已恢复默认背景');
    });

    root.querySelectorAll<HTMLButtonElement>('.bg-opt[data-bg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.bg;
        if (!id) return;
        appData.settings.countdownBg = id;
        ctx.save();
        paint();
      });
    });

    const colorInput = root.querySelector<HTMLInputElement>('#customColor');
    if (colorInput) {
      colorInput.addEventListener('input', () => {
        // 选色过程中只更新预览，不重绘（避免打断取色器）
        const preview = root.querySelector<HTMLElement>('#pvZoom .countdown');
        if (preview) preview.setAttribute('style', countdownStyle(colorInput.value));
      });
      colorInput.addEventListener('change', () => {
        appData.settings.countdownBg = colorInput.value.toUpperCase();
        ctx.save();
        paint();
      });
    }
    tick();
  }

  function tick(): void {
    const now = new Date();
    const p = dayProgress(now);
    const timeEl = root.querySelector<HTMLElement>('.cd-time');
    if (timeEl) timeEl.textContent = formatCountdown(secondsLeft(now));
    const footEl = root.querySelector<HTMLElement>('.cd-foot');
    if (footEl) footEl.textContent = `今天已过 ${p.pastPct}% · 还剩 ${p.leftPct}%`;
    const barEl = root.querySelector<HTMLElement>('.cd-bar i');
    if (barEl) barEl.style.setProperty('--cd-left', `${p.leftPct}%`);
  }

  paint();
  const timer = window.setInterval(tick, 1000);
  const onVisible = (): void => {
    if (document.visibilityState === 'visible') tick();
  };
  document.addEventListener('visibilitychange', onVisible);

  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
