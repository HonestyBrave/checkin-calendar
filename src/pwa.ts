/** 仅在生产构建中注册 Service Worker（开发环境避免缓存干扰） */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // 注册失败不影响正常使用
    });
  });
}

/** 移除托管平台（Netlify 免费版）注入到页面的宣传角标 */
export function removeHostBadge(): void {
  const cleanup = () => {
    document
      .querySelectorAll('iframe#nl-badge-frame, iframe#nl-hud-frame, script[data-nf-variant]')
      .forEach((el) => el.remove());
  };
  cleanup();
  const mo = new MutationObserver(cleanup);
  mo.observe(document.documentElement, { childList: true, subtree: true });
  window.setTimeout(() => mo.disconnect(), 5000);
}
