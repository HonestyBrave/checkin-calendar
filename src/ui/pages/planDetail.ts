import { WEEKDAY_CN, formatMonth, formatShortDate, fromDateStr, monthGrid, todayStr } from '../../core/date';
import {
  matchesRepeat,
  planMonthCount,
  planStreak,
  planTotalCount,
  repeatLabel,
  toggleCheckin,
} from '../../core/stats';
import type { Plan } from '../../core/types';
import { appData } from '../state';
import { showToast } from '../components/toast';
import { esc, monthShift, tintBg } from '../dom';
import type { AppContext, Cleanup, PlanDetailParams } from './types';

export function mountPlanDetail(root: HTMLElement, ctx: AppContext, params: PlanDetailParams): Cleanup | void {
  const found = appData.plans.find((p) => p.id === params.id);
  if (!found) {
    ctx.navigate('#/plans');
    return;
  }
  const plan: Plan = found;

  const start = new Date();
  let today = todayStr(start);
  let viewYear = start.getFullYear();
  let viewMonth = start.getMonth() + 1;

  function calendarHtml(): string {
    const dates = new Set(appData.checkins[plan.id] ?? []);
    const cells = monthGrid(viewYear, viewMonth)
      .map((dateStr) => {
        if (!dateStr) return '<div class="cell muted"></div>';
        const num = fromDateStr(dateStr).getDate();
        const isToday = dateStr === today;
        const done = dates.has(dateStr);
        // 今天或过去：重复规则匹配当天（或已有打卡记录）即可点击打卡 / 补卡 / 取消，不限计划创建日
        const canToggle = dateStr <= today && (matchesRepeat(plan, dateStr) || done);
        const cls = ['cell'];
        if (isToday) cls.push('today');
        if (canToggle) cls.push('tappable');
        if (done) cls.push('done');
        else if (!isToday) cls.push(dateStr < today ? 'past' : 'muted');
        const attrs = canToggle ? ` data-date="${dateStr}" role="button" tabindex="0"` : '';
        if (done) {
          return `<div class="${cls.join(' ')}"${attrs}><div class="num">✓</div></div>`;
        }
        return `<div class="${cls.join(' ')}"${attrs}><div class="num">${num}</div></div>`;
      })
      .join('');

    const monthDone = planMonthCount(plan, appData.checkins, viewYear, viewMonth);
    return `
    <div class="detail-cal">
      <div class="month-head">
        <button class="nav-btn" type="button" data-action="prev-month" aria-label="上个月">‹</button>
        <div class="month-title">${formatMonth(viewYear, viewMonth)} <span>完成 ${monthDone} 天</span></div>
        <button class="nav-btn" type="button" data-action="next-month" aria-label="下个月">›</button>
      </div>
      <div class="weekdays">${WEEKDAY_CN.map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="grid">${cells}</div>
    </div>`;
  }

  function pageHtml(): string {
    const d = new Date();
    const streak = planStreak(plan, appData.checkins, today);
    const monthCount = planMonthCount(plan, appData.checkins, d.getFullYear(), d.getMonth() + 1);
    const total = planTotalCount(plan, appData.checkins);
    const note = '绿色 ✓ 表示当天已完成打卡 · 点击今天或过去日期可打卡 / 补卡';

    return `
    <div class="page">
      <div class="navbar">
        <button class="nav-circle" type="button" data-action="back" aria-label="返回">‹</button>
        <div class="nb-title">${esc(plan.name)}</div>
        <button class="nav-text" type="button" data-action="edit">编辑</button>
      </div>
      <div class="hero">
        <div class="plan-emoji" style="background:${tintBg(plan.color)}">${esc(plan.emoji)}</div>
        <h2>${esc(plan.name)}</h2>
        <p>${repeatLabel(plan)} · 已坚持 ${total} 天</p>
      </div>
      <div class="stats">
        <div class="stat"><b>${streak}</b><span>连续打卡</span></div>
        <div class="stat"><b>${monthCount}</b><span>本月完成</span></div>
        <div class="stat"><b>${total}</b><span>累计天数</span></div>
      </div>
      ${calendarHtml()}
      <div class="note">${note}</div>
    </div>`;
  }

  function paint(): void {
    root.innerHTML = pageHtml();

    root.querySelector('[data-action="back"]')?.addEventListener('click', () => ctx.navigate('#/plans'));
    root.querySelector('[data-action="edit"]')?.addEventListener('click', () => {
      ctx.navigate(`#/edit/${encodeURIComponent(plan.id)}`);
    });
    root.querySelector('[data-action="prev-month"]')?.addEventListener('click', () => {
      const s = monthShift(viewYear, viewMonth, -1);
      viewYear = s.year;
      viewMonth = s.month;
      paint();
    });
    root.querySelector('[data-action="next-month"]')?.addEventListener('click', () => {
      const s = monthShift(viewYear, viewMonth, 1);
      viewYear = s.year;
      viewMonth = s.month;
      paint();
    });
    root.querySelectorAll<HTMLElement>('.detail-cal .grid [data-date]').forEach((cell) => {
      cell.addEventListener('click', () => {
        const dateStr = cell.dataset.date;
        if (!dateStr || dateStr > today) return;
        const done = toggleCheckin(appData, plan.id, dateStr);
        ctx.save();
        paint();
        if (dateStr === today) showToast(done ? '今日已打卡' : '已取消今日打卡');
        else showToast(done ? `已补卡 ${formatShortDate(dateStr)}` : `已取消 ${formatShortDate(dateStr)} 打卡`);
      });
    });
  }

  paint();

  // 跨过午夜自动刷新"今天"
  const timer = window.setInterval(() => {
    const cur = todayStr();
    if (cur !== today) {
      today = cur;
      const d = new Date();
      viewYear = d.getFullYear();
      viewMonth = d.getMonth() + 1;
      paint();
    }
  }, 30_000);

  return () => window.clearInterval(timer);
}
