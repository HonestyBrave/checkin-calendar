import type { AppData, Plan, Repeat, Settings } from './types';

export const STORAGE_KEY = 'checkin.v1';

export const DEFAULT_SETTINGS: Settings = {
  backupEmail: '',
  lastBackupAt: null,
  showCountdown: true,
  countdownBg: 'forest',
};

export function emptyData(): AppData {
  return { plans: [], checkins: {}, settings: { ...DEFAULT_SETTINGS } };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function normalizeRepeat(raw: unknown): Repeat {
  if (!isObject(raw)) return { type: 'daily' };
  if (raw.type === 'workdays') return { type: 'workdays' };
  if (raw.type === 'custom') {
    const days = Array.isArray(raw.days)
      ? [...new Set(raw.days.filter((d): d is number => Number.isInteger(d) && d >= 1 && d <= 7))].sort(
          (a, b) => a - b,
        )
      : [];
    return { type: 'custom', days };
  }
  return { type: 'daily' };
}

function normalizePlan(raw: unknown): Plan | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.name !== 'string') return null;
  return {
    id: raw.id,
    name: raw.name,
    emoji: typeof raw.emoji === 'string' && raw.emoji ? raw.emoji : '📌',
    color: typeof raw.color === 'string' && raw.color ? raw.color : '#23C580',
    repeat: normalizeRepeat(raw.repeat),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
    archived: raw.archived === true,
  };
}

function normalizeCheckins(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!isObject(raw)) return out;
  for (const [planId, dates] of Object.entries(raw)) {
    if (!Array.isArray(dates)) continue;
    const clean = [...new Set(dates.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
    if (clean.length > 0) out[planId] = clean;
  }
  return out;
}

function normalizeSettings(raw: unknown): Settings {
  const base = { ...DEFAULT_SETTINGS };
  if (!isObject(raw)) return base;
  if (typeof raw.backupEmail === 'string') base.backupEmail = raw.backupEmail;
  if (typeof raw.lastBackupAt === 'string' && raw.lastBackupAt) base.lastBackupAt = raw.lastBackupAt;
  else if (raw.lastBackupAt === null) base.lastBackupAt = null;
  if (typeof raw.showCountdown === 'boolean') base.showCountdown = raw.showCountdown;
  if (typeof raw.countdownBg === 'string' && raw.countdownBg) base.countdownBg = raw.countdownBg;
  return base;
}

/** 把任意来源（localStorage / 备份文件）的数据整理成完整结构 */
export function normalizeData(raw: unknown): AppData {
  if (!isObject(raw)) return emptyData();
  const plans: Plan[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw.plans)) {
    for (const item of raw.plans) {
      const plan = normalizePlan(item);
      if (plan && !seen.has(plan.id)) {
        seen.add(plan.id);
        plans.push(plan);
      }
    }
  }
  return {
    plans,
    checkins: normalizeCheckins(raw.checkins),
    settings: normalizeSettings(raw.settings),
  };
}

export function loadData(storage: Pick<Storage, 'getItem'> = localStorage): AppData {
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (!text) return emptyData();
    return normalizeData(JSON.parse(text));
  } catch {
    return emptyData();
  }
}

export function saveData(
  data: AppData,
  storage: Pick<Storage, 'setItem'> = localStorage,
): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 存储空间不足 / 隐私模式：忽略，不影响当前会话
  }
}

export function createPlanId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface NewPlanInput {
  name: string;
  emoji: string;
  color: string;
  repeat: Repeat;
}

export function createPlan(input: NewPlanInput, now: Date = new Date()): Plan {
  return {
    id: createPlanId(),
    name: input.name.trim(),
    emoji: input.emoji,
    color: input.color,
    repeat: input.repeat,
    createdAt: now.toISOString(),
    archived: false,
  };
}
