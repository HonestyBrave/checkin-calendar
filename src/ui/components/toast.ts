let toastEl: HTMLDivElement | null = null;
let hideTimer: number | undefined;
let removeTimer: number | undefined;

/** 底部轻提示 */
export function showToast(message: string, duration = 2200): void {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    document.body.appendChild(toastEl);
  }
  const el = toastEl;
  el.textContent = message;
  window.clearTimeout(hideTimer);
  window.clearTimeout(removeTimer);
  // 重新触发过渡
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  hideTimer = window.setTimeout(() => el.classList.remove('show'), duration);
  removeTimer = window.setTimeout(() => {
    el.classList.remove('show');
  }, duration + 250);
}
