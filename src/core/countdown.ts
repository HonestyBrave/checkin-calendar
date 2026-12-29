export interface BgPreset {
  id: string;
  name: string;
  from: string;
  to: string;
}

export const BG_PRESETS: BgPreset[] = [
  { id: 'forest', name: '墨绿', from: '#182C23', to: '#0D3B2A' },
  { id: 'ocean', name: '深海蓝', from: '#16263F', to: '#0E3A5C' },
  { id: 'obsidian', name: '曜石黑', from: '#1C1F23', to: '#2B3037' },
  { id: 'violet', name: '暗夜紫', from: '#261E44', to: '#3C2B6E' },
  { id: 'coffee', name: '暖咖', from: '#2E2118', to: '#4A3323' },
  { id: 'wine', name: '酒红', from: '#361821', to: '#5A2434' },
];

export const DEFAULT_BG_ID = 'forest';
export const CUSTOM_FALLBACK_HEX = '#2B2F5E';

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function normalizeHex(input: string): string | null {
  if (!HEX_RE.test(input)) return null;
  let hex = input.slice(1);
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((c) => c + c)
      .join('');
  }
  return `#${hex.toUpperCase()}`;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const norm = normalizeHex(hex);
  if (!norm) return null;
  const num = parseInt(norm.slice(1), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  if (!ca || !cb) return a;
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, ca[2] + (cb[2] - ca[2]) * k);
}

function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}

function contrast(l1: number, l2: number): number {
  const a = Math.max(l1, l2) + 0.05;
  const b = Math.min(l1, l2) + 0.05;
  return a / b;
}

export interface ResolvedBg {
  presetId: string | null;
  customHex: string | null;
  name: string;
  from: string;
  to: string;
}

export function resolveBg(value: string | null | undefined): ResolvedBg {
  const preset = BG_PRESETS.find((p) => p.id === value);
  if (preset) {
    return { presetId: preset.id, customHex: null, name: preset.name, from: preset.from, to: preset.to };
  }
  const custom = value ? normalizeHex(value) : null;
  if (custom) {
    return {
      presetId: null,
      customHex: custom,
      name: '自定义',
      from: custom,
      to: mixHex(custom, '#000000', 0.28),
    };
  }
  const def = BG_PRESETS[0];
  return { presetId: def.id, customHex: null, name: def.name, from: def.from, to: def.to };
}

export interface BgPalette {
  dark: boolean;
  text: string;
  label: string;
  foot: string;
  track: string;
  accent: string;
  fillFrom: string;
  fillTo: string;
  glow: string;
  /** 卡片内圆点光斑颜色 */
  orb: string;
}

/** 根据背景明暗自动选择文字 / 进度条配色 */
export function paletteFor(bg: ResolvedBg): BgPalette {
  const baseLum = Math.max(luminance(bg.from), luminance(bg.to));
  const whiteContrast = contrast(1, baseLum);
  const inkLum = luminance('#14231B');
  const inkContrast = contrast(baseLum, inkLum);
  const dark = whiteContrast >= inkContrast;
  if (dark) {
    return {
      dark: true,
      text: '#FFFFFF',
      label: 'rgba(255,255,255,0.74)',
      foot: 'rgba(255,255,255,0.62)',
      track: 'rgba(255,255,255,0.14)',
      accent: '#46E9A6',
      fillFrom: '#0FA45F',
      fillTo: '#17B871',
      glow: 'rgba(70,233,166,0.34)',
      orb: 'rgba(70,233,166,0.30)',
    };
  }
  return {
    dark: false,
    text: '#14231B',
    label: 'rgba(20,35,27,0.66)',
    foot: 'rgba(20,35,27,0.56)',
    track: 'rgba(20,35,27,0.12)',
    accent: '#12945A',
    fillFrom: '#0FA45F',
    fillTo: '#17B871',
    glow: 'rgba(23,184,113,0.22)',
    orb: 'rgba(23,184,113,0.22)',
  };
}

/** 生成倒计时卡片的内联 CSS 变量 */
export function countdownStyle(bgValue: string | null | undefined): string {
  const bg = resolveBg(bgValue);
  const p = paletteFor(bg);
  return [
    `--cd-from:${bg.from}`,
    `--cd-to:${bg.to}`,
    `--cd-text:${p.text}`,
    `--cd-label:${p.label}`,
    `--cd-foot:${p.foot}`,
    `--cd-track:${p.track}`,
    `--cd-accent:${p.accent}`,
    `--cd-fill-a:${p.fillFrom}`,
    `--cd-fill-b:${p.fillTo}`,
    `--cd-glow:${p.glow}`,
    `--cd-orb:${p.orb}`,
  ].join(';');
}

/** 距离当日 24:00 还剩多少秒（0 ~ 86400） */
export function secondsLeft(now: Date): number {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const s = Math.floor((end - now.getTime()) / 1000);
  return Math.max(0, Math.min(86400, s));
}

/** 时:分:秒（午夜归零显示 00:00:00） */
export function formatCountdown(seconds: number): string {
  let s = Math.max(0, Math.min(86400, Math.floor(seconds)));
  if (s >= 86400) s = 0;
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return [hh, mm, ss].map((n) => String(n).padStart(2, '0')).join(':');
}

export interface DayProgress {
  pastPct: number;
  leftPct: number;
}

/** 今天已过 / 还剩百分比（两者相加恒为 100） */
export function dayProgress(now: Date): DayProgress {
  const s = secondsLeft(now);
  const pastPct = Math.max(0, Math.min(100, Math.round((1 - s / 86400) * 100)));
  return { pastPct, leftPct: 100 - pastPct };
}
