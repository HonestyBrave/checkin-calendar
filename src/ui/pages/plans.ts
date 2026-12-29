import { todayStr } from '../../core/date';
import {
  isDone,
  planMonthCount,
  planStreak,
  plansForDate,
  weekStatus,
} from '../../core/stats';
import type { Plan } from '../../core/types';
import { appData } from '../state';
import { tabbarHtml } from '../components/tabbar';
import { esc, tintBg } from '../dom';
import type { AppContext } from './types';

function planCardHtml(plan: Plan, today: string): string {
  const now = new Date();
  const streak = planStreak(plan, appData.checkins, today);
  const monthCount = planMonthCount(plan, appData.checkins, now.getFullYear(), now.getMonth() + 1);
  const week = weekStatus(appData, plan, today);
  const weekHtml = week
    .map((c) => {
      const cls = ['wd'];
      if (c.done) cls.push('on');
      if (c.isToday) cls.push('now', 'today');
      return `<div class="${cls.join(' ')}"><i>${c.done ? '✓' : ''}</i><span>${c.label}</span></div>`;
    })
    .join('');

  return `
  <button class="plan-card" type="button" data-plan-id="${esc(plan.id)}">
    <div class="plan-top">
      <div class="plan-emoji" style="background:${tintBg(plan.color)}">${esc(plan.emoji)}</div>
      <div class="plan-info">
        <span class="plan-name">${esc(plan.name)}</span>
        <span class="plan-sub">连续 <b>${streak} 天</b> · 本月 ${monthCount} 天</span>
      </div>
      <span class="chev">›</span>
    </div>
    <div class="week-row">${weekHtml}</div>
  </button>`;
}

export function mountPlans(root: HTMLElement, ctx: AppContext): void {
  const today = todayStr();
  const plans = appData.plans.filter((p) => !p.archived);
  const todayPlans = plansForDate(appData, today);
  const doneToday = todayPlans.filter((p) => isDone(appData, p.id, today)).length;

  let body: string;
  if (plans.length === 0) {
    body = `
    <div class="empty-card">
      <div class="e-ico">📋</div>
      <div class="e-title">还没有计划</div>
      <div class="e-sub">创建一个计划，选择图标和重复频率，<br>每天点一下就能留下记录</div>
      <button class="e-btn" type="button" data-action="new">＋ 新建计划</button>
    </div>`;
  } else {
    body = plans.map((p) => planCardHtml(p, today)).join('');
  }

  root.innerHTML = `
  <div class="page has-tabbar">
    <div class="header">
      <div class="hrow">
        <div>
          <span class="date-label">${plans.length} 个计划 · 今日完成 ${doneToday} 项</span>
          <div class="title">我的计划</div>
        </div>
        <button class="add-btn" type="button" data-action="new" aria-label="新建计划">＋</button>
      </div>
    </div>
    ${body}
  </div>
  ${tabbarHtml('plans')}`;

  const goNew = (): void => ctx.navigate('#/new');
  root.querySelectorAll('[data-action="new"]').forEach((btn) => btn.addEventListener('click', goNew));
  root.querySelectorAll<HTMLButtonElement>('.plan-card[data-plan-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.planId;
      if (id) ctx.navigate(`#/plan/${encodeURIComponent(id)}`);
    });
  });
}
