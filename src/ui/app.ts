import { setPendingImport } from './importState';
import { persist } from './state';
import { mountBg } from './pages/bg';
import { mountMe } from './pages/me';
import { mountPlanDetail } from './pages/planDetail';
import { mountPlanForm } from './pages/planForm';
import { mountPlans } from './pages/plans';
import { mountRestore } from './pages/restore';
import { mountToday } from './pages/today';
import type { AppContext, Cleanup } from './pages/types';

type Route =
  | { name: 'today' }
  | { name: 'plans' }
  | { name: 'plan'; id: string }
  | { name: 'new' }
  | { name: 'edit'; id: string }
  | { name: 'me' }
  | { name: 'bg' }
  | { name: 'restore'; autoFile: boolean };

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function parseRoute(hash: string): Route | null {
  const raw = hash.replace(/^#/, '');
  const segs = raw.split('/').filter(Boolean);
  if (segs.length === 0) return { name: 'today' };

  switch (segs[0]) {
    case 'today':
      return segs.length === 1 ? { name: 'today' } : null;
    case 'plans':
      return segs.length === 1 ? { name: 'plans' } : null;
    case 'plan':
      return segs.length === 2 ? { name: 'plan', id: safeDecode(segs[1]) } : null;
    case 'new':
      return segs.length === 1 ? { name: 'new' } : null;
    case 'edit':
      return segs.length === 2 ? { name: 'edit', id: safeDecode(segs[1]) } : null;
    case 'me':
      if (segs.length === 1) return { name: 'me' };
      if (segs.length === 2 && segs[1] === 'countdown-bg') return { name: 'bg' };
      return null;
    case 'restore':
      if (segs.length === 1) return { name: 'restore', autoFile: false };
      if (segs.length === 2 && segs[1] === 'file') return { name: 'restore', autoFile: true };
      return null;
    default:
      return null;
  }
}

export function startApp(root: HTMLElement): void {
  let cleanup: Cleanup | null = null;

  const ctx: AppContext = {
    save: () => persist(),
    navigate: (hash: string) => {
      if (location.hash === hash) render();
      else location.hash = hash;
    },
  };

  function setCleanup(result: Cleanup | void): void {
    cleanup = typeof result === 'function' ? result : null;
  }

  function cleanupCurrent(): void {
    if (cleanup) {
      try {
        cleanup();
      } catch {
        // 忽略清理异常
      }
    }
    cleanup = null;
  }

  function render(): void {
    cleanupCurrent();
    let route = parseRoute(location.hash);
    if (!route) {
      history.replaceState(null, '', `${location.pathname}${location.search}#/today`);
      route = { name: 'today' };
    }
    root.innerHTML = '';

    switch (route.name) {
      case 'today':
        setCleanup(mountToday(root, ctx));
        break;
      case 'plans':
        setCleanup(mountPlans(root, ctx));
        break;
      case 'plan':
        setCleanup(mountPlanDetail(root, ctx, { id: route.id }));
        break;
      case 'new':
        setCleanup(mountPlanForm(root, ctx, { mode: 'create' }));
        break;
      case 'edit':
        setCleanup(mountPlanForm(root, ctx, { mode: 'edit', id: route.id }));
        break;
      case 'me':
        setCleanup(mountMe(root, ctx));
        break;
      case 'bg':
        setCleanup(mountBg(root, ctx));
        break;
      case 'restore':
        setCleanup(mountRestore(root, ctx, { autoFile: route.autoFile }));
        break;
    }
  }

  // 一键恢复链接：https://<host>/#import=<备份码>
  function handleSpecialHash(): void {
    const importMatch = location.hash.match(/^#import=(.+)$/);
    if (importMatch) {
      setPendingImport(safeDecode(importMatch[1]));
      history.replaceState(null, '', `${location.pathname}${location.search}#/restore`);
    } else if (!location.hash || location.hash === '#') {
      history.replaceState(null, '', `${location.pathname}${location.search}#/today`);
    }
  }

  handleSpecialHash();

  window.addEventListener('hashchange', () => {
    handleSpecialHash();
    render();
    window.scrollTo(0, 0);
  });

  render();
}
