const ESC_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** HTML 转义，所有用户输入拼进模板前必须经过它 */
export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESC_MAP[c] ?? c);
}

/** 计划主题色的浅色底（8 位 hex，如 #23C5801F） */
export function tintBg(color: string, alphaHex = '1F'): string {
  const hex = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#23C580';
  return `${hex}${alphaHex}`;
}

export function $<T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string): T {
  const el = root.querySelector(selector);
  if (!el) throw new Error(`元素不存在: ${selector}`);
  return el as T;
}

export function monthShift(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}
