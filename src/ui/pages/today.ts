import { WEEKDAY_CN, addDays, formatCN, formatMonth, fromDateStr, monthGrid, todayStr } from '../../core/date';
import { countdownStyle, dayProgress, formatCountdown, secondsLeft } from '../../core/countdown';
import {
  daySummary,
  isDone,
  missedForDate,
  monthDoneDays,
  overallStreak,
  planStreak,
  plansForDate,
  toggleCheckin,
} from '../../core/stats';
import { appData } from '../state';
import { tabbarHtml } from '../components/tabbar';
import { showToast } from '../components/toast';
import { openDaySheet } from '../components/daySheet';
import { esc, monthShift, tintBg } from '../dom';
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

export function mountToday(root: HTMLElement, ctx: AppContext): Cleanup {
  let now = new Date();
  let today = todayStr(now);
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth() + 1;

  function calendarHtml(): string {
    const cells = monthGrid(viewYear, viewMonth).map((dateStr) => {
      if (!dateStr) return '<div class="cell muted"></div>';
      const num = fromDateStr(dateStr).getDate();
      const s = daySummary(appData, dateStr);
      const isToday = dateStr === today;
      const pastDate = dateStr < today;
      const clickable = dateStr <= today;
      const cls: string[] = ['cell'];
      if (isToday) cls.push('today');
      if (clickable) cls.push('tappable');
      const attrs = clickable ? ` data-date="${dateStr}" role="button" tabindex="0"` : '';
      if (s.allDone) {
        cls.push('done');
        return `<div class="${cls.join(' ')}"${attrs}><div class="num">✓</div></div>`;
      }
      if (s.partial) cls.push('partial');
      if (!isToday) cls.push(pastDate ? 'past' : 'muted');
      return `<div class="${cls.join(' ')}"${attrs}><div class="num">${num}</div>${s.partial ? '<i class="dot"></i>' : ''}</div>`;
    }).join('');

    const doneDays = monthDoneDays(appData, viewYear, viewMonth);
    return `
    <div class="card month-card">
      <div class="month-head">
        <button class="nav-btn" type="button" data-action="prev-month" aria-label="上个月">‹</button>
        <div class="month-title">${formatMonth(viewYear, viewMonth)} <span>本月 ${doneDays} 天</span></div>
        <button class="nav-btn" type="button" data-action="next-month" aria-label="下个月">›</button>
        <button class="today-pill" type="button" data-action="go-today">今天</button>
      </div>
      <div class="weekdays">${WEEKDAY_CN.map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="grid">${cells}</div>
      <div class="legend">
        <span><i class="g">✓</i> 已完成</span>
        <span><i style="color:#35C98A">●</i> 部分完成</span>
        <span><i style="color:#8D9C94">7</i> 未完成 / 未来</span>
        <span>点过去日期可补卡</span>
      </div>
    </div>`;
  }

  /** 昨天有应打卡但没打卡的计划时，显示「去补卡」入口 */
  function missedBarHtml(): string {
    const yesterday = addDays(today, -1);
    const missed = missedForDate(appData, yesterday);
    if (missed.length === 0) return '';
    const names = missed.map((p) => p.name).join('、');
    return `
    <button class="miss-bar" type="button" data-action="backfill-yesterday">
      <span class="mb-ico">📌</span>
      <span class="mb-body">
        <b>昨天有 ${missed.length} 项忘记打卡</b>
        <small>${esc(names)}</small>
      </span>
      <span class="mb-go">去补卡</span>
    </button>`;
  }

  function tasksHtml(): string {
    const plans = plansForDate(appData, today);
    const doneCount = plans.filter((p) => isDone(appData, p.id, today)).length;

    let body: string;
    if (plans.length === 0) {
      if (appData.plans.length === 0) {
        body = `
        <div class="empty-card">
          <div class="e-ico">🌱</div>
          <div class="e-title">还没有计划</div>
          <div class="e-sub">先创建一个每天想坚持的小习惯，<br>打卡后这里会显示今天的待办</div>
          <button class="e-btn" type="button" data-action="empty-new">＋ 新建计划</button>
        </div>`;
      } else {
        body = `
        <div class="empty-card">
          <div class="e-ico">🍃</div>
          <div class="e-title">今天没有要打卡的计划</div>
          <div class="e-sub">好好休息一天，或去「计划」里调整重复频率</div>
          <button class="e-btn" type="button" data-action="empty-plans">查看全部计划</button>
        </div>`;
      }
    } else {
      body = plans
        .map((p) => {
          const done = isDone(appData, p.id, today);
          const streak = planStreak(p, appData.checkins, today);
          const sub = streak > 0 ? `已连续 ${streak} 天` : '今天还没打卡';
          return `
          <button class="task ${done ? 'done' : 'pending'}" type="button" data-plan-id="${esc(p.id)}">
            <span class="tick">${done ? '✓' : ''}</span>
            <span class="t-emoji" style="background:${tintBg(p.color)}">${esc(p.emoji)}</span>
            <span class="t-body">
              <span class="t-name">${esc(p.name)}</span>
              <span class="t-sub">${sub}</span>
            </span>
            <span class="t-tag">${done ? '已完成' : '待完成'}</span>
          </button>`;
        })
        .join('');
    }

    return `
    <div class="section-head">
      <h2>今日计划</h2>
      <span>${plans.length > 0 ? `已完成 ${doneCount} / ${plans.length}` : '点一下右边的圆圈即可打卡'}</span>
    </div>
    ${body}`;
  }

  function pageHtml(): string {
    const plans = plansForDate(appData, today);
    const doneCount = plans.filter((p) => isDone(appData, p.id, today)).length;
    const remaining = plans.length - doneCount;
    const streak = overallStreak(appData, today);

    let sub: string;
    if (appData.plans.length === 0) sub = '添加第一个计划吧';
    else if (plans.length === 0) sub = '今天没有安排';
    else if (remaining === 0) sub = '今日全部完成 🎉';
    else sub = `还有 ${remaining} 项待完成`;

    return `
    <div class="page has-tabbar">
      <div class="header">
        <div class="hrow">
          <span class="date-label">${formatCN(today)}</span>
          <span class="streak">${streak > 0 ? `🔥 连续 ${streak} 天` : '🌱 从今天开始'}</span>
        </div>
        <div class="title">今天<small>${sub}</small></div>
      </div>
      ${appData.settings.showCountdown ? countdownHtml(now, appData.settings.countdownBg) : ''}
      ${calendarHtml()}
      ${missedBarHtml()}
      ${tasksHtml()}
    </div>
    ${tabbarHtml('today')}`;
  }

  function tick(): void {
    const cur = new Date();
    const curDay = todayStr(cur);
    if (curDay !== today) {
      // 跨过午夜：日期与新的一天计划自动刷新
      now = cur;
      today = curDay;
      viewYear = cur.getFullYear();
      viewMonth = cur.getMonth() + 1;
      paint();
      return;
    }
    now = cur;
    const p = dayProgress(now);
    const timeEl = root.querySelector<HTMLElement>('.cd-time');
    if (timeEl) timeEl.textContent = formatCountdown(secondsLeft(now));
    const footEl = root.querySelector<HTMLElement>('.cd-foot');
    if (footEl) footEl.textContent = `今天已过 ${p.pastPct}% · 还剩 ${p.leftPct}%`;
    const barEl = root.querySelector<HTMLElement>('.cd-bar i');
    if (barEl) barEl.style.setProperty('--cd-left', `${p.leftPct}%`);
  }

  function paint(): void {
    root.innerHTML = pageHtml();
    tick();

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
    root.querySelector('[data-action="go-today"]')?.addEventListener('click', () => {
      const d = new Date();
      viewYear = d.getFullYear();
      viewMonth = d.getMonth() + 1;
      paint();
    });
    root.querySelector('[data-action="empty-new"]')?.addEventListener('click', () => ctx.navigate('#/new'));
    root.querySelector('[data-action="empty-plans"]')?.addEventListener('click', () => ctx.navigate('#/plans'));

    // 点击月历上的今天 / 过去日期，打开当天补卡弹层
    root.querySelectorAll<HTMLElement>('.month-card .grid [data-date]').forEach((cell) => {
      cell.addEventListener('click', () => {
        const dateStr = cell.dataset.date;
        if (!dateStr || dateStr > today) return;
        openDaySheet({
          dateStr,
          today,
          onChange: () => {
            ctx.save();
            paint();
          },
        });
      });
    });
    root.querySelector('[data-action="backfill-yesterday"]')?.addEventListener('click', () => {
      openDaySheet({
        dateStr: addDays(today, -1),
        today,
        onChange: () => {
          ctx.save();
          paint();
        },
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.task[data-plan-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.planId;
        if (!id) return;
        const plan = appData.plans.find((p) => p.id === id);
        if (!plan) return;
        const done = toggleCheckin(appData, id, today);
        ctx.save();
        paint();
        showToast(done ? `已完成「${plan.name}」` : `已取消「${plan.name}」`);
      });
    });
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
