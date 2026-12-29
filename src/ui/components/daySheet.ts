import { formatCN } from '../../core/date';
import { isDone, plansForBackfill, repeatLabel, toggleCheckin } from '../../core/stats';
import { appData } from '../state';
import { esc, tintBg } from '../dom';
import { showToast } from './toast';

export interface DaySheetOptions {
  dateStr: string;
  today: string;
  /** 每次打卡 / 取消后触发（调用方负责保存并刷新底层页面） */
  onChange?: () => void;
}

/** 某天的打卡 / 补卡底部弹层：列出当天应打卡的计划，点一下即可切换 */
export function openDaySheet(opts: DaySheetOptions): void {
  const { dateStr, today, onChange } = opts;
  const isToday = dateStr === today;

  const mask = document.createElement('div');
  mask.className = 'sheet-mask';

  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    mask.remove();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
  };

  const render = (): void => {
    const plans = plansForBackfill(appData, dateStr);
    const doneCount = plans.filter((p) => isDone(appData, p.id, dateStr)).length;

    let listHtml: string;
    if (plans.length === 0) {
      listHtml = `<div class="sheet-empty"><div class="se-ico">🌿</div>${isToday ? '今天' : '这天'}没有需要打卡的计划<br><small>按计划重复规则（每天 / 工作日 / 自定义周几）判断</small></div>`;
    } else {
      listHtml = plans
        .map((p) => {
          const done = isDone(appData, p.id, dateStr);
          const tag = done ? (isToday ? '已完成' : '已补卡') : isToday ? '待完成' : '未打卡';
          return `
          <button class="task ${done ? 'done' : 'pending'}" type="button" data-plan-id="${esc(p.id)}">
            <span class="tick">${done ? '✓' : ''}</span>
            <span class="t-emoji" style="background:${tintBg(p.color)}">${esc(p.emoji)}</span>
            <span class="t-body">
              <span class="t-name">${esc(p.name)}</span>
              <span class="t-sub">${esc(repeatLabel(p))}</span>
            </span>
            <span class="t-tag">${tag}</span>
          </button>`;
        })
        .join('');
    }

    const sub =
      plans.length === 0
        ? ''
        : `${isToday ? '点一下即可打卡或取消' : '忘记打卡了？点一下即可补卡或取消'} · 已完成 ${doneCount}/${plans.length}`;

    mask.innerHTML = `
      <div class="sheet-card" role="dialog" aria-modal="true" aria-label="${esc(formatCN(dateStr))}">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <div class="sheet-title">${esc(formatCN(dateStr))}</div>
          <button class="sheet-done" type="button" data-action="close-sheet">完成</button>
        </div>
        ${sub ? `<div class="sheet-sub">${sub}</div>` : ''}
        <div class="sheet-list">${listHtml}</div>
      </div>`;

    mask.querySelector('[data-action="close-sheet"]')?.addEventListener('click', close);
    mask.querySelectorAll<HTMLButtonElement>('.sheet-list .task[data-plan-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.planId;
        if (!id) return;
        const plan = appData.plans.find((p) => p.id === id);
        if (!plan) return;
        const done = toggleCheckin(appData, id, dateStr);
        onChange?.();
        render();
        if (isToday) showToast(done ? `已完成「${plan.name}」` : `已取消「${plan.name}」`);
        else showToast(done ? `已补卡「${plan.name}」` : `已取消补卡「${plan.name}」`);
      });
    });
  };

  mask.addEventListener('click', (e) => {
    if (e.target === mask) close();
  });
  document.addEventListener('keydown', onKey);
  render();
  document.body.appendChild(mask);
}
