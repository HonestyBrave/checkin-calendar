import { todayStr } from '../../core/date';
import { needsBackup } from '../../core/stats';
import { appData } from '../state';
import { iconMe, iconPlans, iconToday } from '../icons';

export type TabKey = 'today' | 'plans' | 'me';

/** 底部三项导航：今天 / 计划 / 我的 */
export function tabbarHtml(active: TabKey): string {
  const dot = needsBackup(appData, todayStr());
  return `
<nav class="tabbar" aria-label="主导航">
  <a class="tab${active === 'today' ? ' active' : ''}" href="#/today">
    <span class="ico">${iconToday(active === 'today')}</span>
    <span>今天</span>
  </a>
  <a class="tab${active === 'plans' ? ' active' : ''}" href="#/plans">
    <span class="ico">${iconPlans(active === 'plans')}</span>
    <span>计划</span>
  </a>
  <a class="tab${active === 'me' ? ' active' : ''}" href="#/me">
    <span class="ico">${iconMe(active === 'me')}</span>
    <span>我的</span>
    ${dot ? '<i class="red-dot" aria-label="需要备份"></i>' : ''}
  </a>
</nav>`;
}
