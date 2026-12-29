export interface ModalOptions {
  title: string;
  body?: string;
  input?: {
    value?: string;
    placeholder?: string;
    type?: string;
    maxlength?: number;
    inputmode?: string;
  };
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  /** 返回 false 阻止弹窗关闭（例如校验失败） */
  onConfirm?: (value: string) => boolean | void;
  onCancel?: () => void;
}

/** 通用弹窗：确认 / 输入 */
export function openModal(opts: ModalOptions): void {
  const mask = document.createElement('div');
  mask.className = 'modal-mask';

  const card = document.createElement('div');
  card.className = 'modal-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');

  const title = document.createElement('div');
  title.className = 'modal-title';
  title.textContent = opts.title;
  card.appendChild(title);

  let inputEl: HTMLInputElement | null = null;

  if (opts.body) {
    const body = document.createElement('div');
    body.className = 'modal-body';
    body.textContent = opts.body;
    card.appendChild(body);
  }

  if (opts.input) {
    inputEl = document.createElement('input');
    inputEl.className = 'modal-input';
    inputEl.type = opts.input.type ?? 'text';
    inputEl.value = opts.input.value ?? '';
    inputEl.placeholder = opts.input.placeholder ?? '';
    if (opts.input.maxlength) inputEl.maxLength = opts.input.maxlength;
    if (opts.input.inputmode) inputEl.setAttribute('inputmode', opts.input.inputmode);
    inputEl.autocomplete = 'off';
    inputEl.autocapitalize = 'off';
    inputEl.spellcheck = false;
    card.appendChild(inputEl);
  }

  const actions = document.createElement('div');
  actions.className = 'modal-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'modal-btn';
  cancelBtn.textContent = opts.cancelText ?? '取消';
  actions.appendChild(cancelBtn);

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = `modal-btn ${opts.danger ? 'danger' : 'primary'}`;
  confirmBtn.textContent = opts.confirmText ?? '确定';
  actions.appendChild(confirmBtn);

  card.appendChild(actions);
  mask.appendChild(card);

  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    mask.remove();
  };

  const cancel = (): void => {
    close();
    opts.onCancel?.();
  };

  const confirm = (): void => {
    const value = inputEl ? inputEl.value.trim() : '';
    const result = opts.onConfirm?.(value);
    if (result === false) return;
    close();
  };

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') cancel();
    if (e.key === 'Enter' && inputEl) {
      e.preventDefault();
      confirm();
    }
  };

  cancelBtn.addEventListener('click', cancel);
  confirmBtn.addEventListener('click', confirm);
  mask.addEventListener('click', (e) => {
    if (e.target === mask) cancel();
  });
  document.addEventListener('keydown', onKey);

  document.body.appendChild(mask);
  if (inputEl) {
    const el = inputEl;
    window.setTimeout(() => {
      el.focus();
      el.select();
    }, 60);
  }
}
