import type { AppData, BackupPayload, Plan, RestoreMode } from './types';
import { isValidDateStr } from './date';
import { normalizeData } from './store';

export const PREFIX_DEFLATE = 'RJ1:';
export const PREFIX_PLAIN = 'RJ0:';
const MAX_CODE_LENGTH = 200_000;

/* ---------------- base64url ---------------- */

export function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToBytes(text: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error('备份码包含非法字符');
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ---------------- deflate-raw（不支持时降级 RJ0） ---------------- */

type RawTransform = { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> };

async function transformRaw(bytes: Uint8Array, transform: RawTransform): Promise<Uint8Array | null> {
  try {
    const rs = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
    const stream = rs.pipeThrough(transform);
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  return transformRaw(bytes, new CompressionStream('deflate-raw') as unknown as RawTransform);
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  return transformRaw(bytes, new DecompressionStream('deflate-raw') as unknown as RawTransform);
}

/* ---------------- 校验 ---------------- */

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** 校验并规整备份 JSON，不合法时抛出中文错误 */
export function validatePayload(raw: unknown): BackupPayload {
  if (!isObject(raw)) throw new Error('备份内容格式不正确');
  if (raw.v !== 1) throw new Error('不支持的备份版本');
  if (typeof raw.at !== 'string' || !raw.at) throw new Error('备份缺少时间信息');
  if (!Array.isArray(raw.plans)) throw new Error('备份缺少计划数据');
  if (!isObject(raw.checkins)) throw new Error('备份缺少打卡记录');

  const normalized = normalizeData({ plans: raw.plans, checkins: raw.checkins });
  return {
    v: 1,
    at: raw.at,
    plans: normalized.plans.map((p) => ({ ...p, repeat: { ...p.repeat } as Plan['repeat'] })),
    checkins: normalized.checkins,
  };
}

function decodeBytesToPayload(bytes: Uint8Array): BackupPayload {
  let text = '';
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('备份码内容已损坏');
  }
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('备份码内容无法解析');
  }
  return validatePayload(obj);
}

/** 从备份码或整封备份邮件文本里提取备份码 */
export function extractCode(input: string): string | null {
  if (!input) return null;
  const re = /RJ[01]:[A-Za-z0-9_-]+/;
  const direct = input.match(re);
  if (!direct || direct.index === undefined) return null;
  const rest = input.slice(direct.index + direct[0].length);
  // 备份码被换行拆开时（下一段仍是较长的 base64url 片段），改为去除空白后再匹配
  const cont = rest.match(/^\s*([A-Za-z0-9_-]+)/);
  if (cont && cont[1].length >= 12) {
    const compact = input.replace(/\s+/g, '');
    const m = compact.match(re);
    if (m) return m[0];
  }
  return direct[0];
}

/* ---------------- 编码 / 解码 ---------------- */

export async function encodeBackup(payload: BackupPayload): Promise<string> {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  const compressed = await deflateRaw(bytes);
  if (compressed && compressed.length > 0) {
    return PREFIX_DEFLATE + bytesToBase64Url(compressed);
  }
  return PREFIX_PLAIN + bytesToBase64Url(bytes);
}

export async function decodeBackup(input: string): Promise<BackupPayload> {
  const code = extractCode(input);
  if (!code) throw new Error('没有找到有效的备份码');
  if (code.length > MAX_CODE_LENGTH) throw new Error('备份码过长，内容可能不完整');
  if (code.startsWith(PREFIX_DEFLATE)) {
    let bytes: Uint8Array;
    try {
      bytes = base64UrlToBytes(code.slice(PREFIX_DEFLATE.length));
    } catch {
      throw new Error('备份码格式不正确');
    }
    const inflated = await inflateRaw(bytes);
    if (!inflated) throw new Error('备份码解压失败，请确认完整复制');
    return decodeBytesToPayload(inflated);
  }
  if (code.startsWith(PREFIX_PLAIN)) {
    let bytes: Uint8Array;
    try {
      bytes = base64UrlToBytes(code.slice(PREFIX_PLAIN.length));
    } catch {
      throw new Error('备份码格式不正确');
    }
    return decodeBytesToPayload(bytes);
  }
  throw new Error('不支持的备份码版本');
}

/* ---------------- 生成 / 解析 / 合并 ---------------- */

export function buildPayload(data: AppData, now: Date = new Date()): BackupPayload {
  const planIds = new Set(data.plans.map((p) => p.id));
  const plans: Plan[] = data.plans.map((p) => ({
    ...p,
    repeat: { ...p.repeat, ...(p.repeat.type === 'custom' ? { days: [...p.repeat.days] } : {}) } as Plan['repeat'],
  }));
  const checkins: Record<string, string[]> = {};
  for (const [planId, dates] of Object.entries(data.checkins)) {
    if (!planIds.has(planId)) continue;
    const clean = [...new Set(dates)].sort();
    if (clean.length > 0) checkins[planId] = clean;
  }
  return { v: 1, at: now.toISOString(), plans, checkins };
}

export function parseBackupJson(text: string): BackupPayload {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('不是有效的备份文件（JSON 解析失败）');
  }
  return validatePayload(obj);
}

/** 同时接受 .json 备份文件和纯备份码文本 */
export async function parseBackupText(text: string): Promise<BackupPayload> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('内容为空');
  if (extractCode(trimmed)) return decodeBackup(trimmed);
  return parseBackupJson(trimmed);
}

export interface BackupSummary {
  at: string;
  planCount: number;
  recordCount: number;
  firstDate: string | null;
  lastDate: string | null;
}

export function summarizeBackup(payload: BackupPayload): BackupSummary {
  let recordCount = 0;
  let firstDate: string | null = null;
  let lastDate: string | null = null;
  for (const dates of Object.values(payload.checkins)) {
    for (const d of dates) {
      if (!isValidDateStr(d)) continue;
      recordCount++;
      if (!firstDate || d < firstDate) firstDate = d;
      if (!lastDate || d > lastDate) lastDate = d;
    }
  }
  return {
    at: payload.at,
    planCount: payload.plans.length,
    recordCount,
    firstDate,
    lastDate,
  };
}

function clonePayload(payload: BackupPayload): Pick<AppData, 'plans' | 'checkins'> {
  return {
    plans: payload.plans.map((p) => ({
      ...p,
      repeat: { ...p.repeat, ...(p.repeat.type === 'custom' ? { days: [...p.repeat.days] } : {}) } as Plan['repeat'],
    })),
    checkins: Object.fromEntries(Object.entries(payload.checkins).map(([k, v]) => [k, [...v]])),
  };
}

/** 覆盖导入：清空本机数据，完全还原为备份内容（保留本机设置） */
export function applyOverwrite(local: AppData, incoming: BackupPayload): AppData {
  return { ...clonePayload(incoming), settings: { ...local.settings } };
}

/** 合并导入：保留本机数据，计划按 id 去重，打卡按"计划id+日期"去重 */
export function applyMerge(local: AppData, incoming: BackupPayload): AppData {
  const plans: Plan[] = local.plans.map((p) => ({ ...p }));
  const ids = new Set(plans.map((p) => p.id));
  for (const p of incoming.plans) {
    if (!ids.has(p.id)) {
      ids.add(p.id);
      plans.push({
        ...p,
        repeat: { ...p.repeat, ...(p.repeat.type === 'custom' ? { days: [...p.repeat.days] } : {}) } as Plan['repeat'],
      });
    }
  }
  const checkins: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(local.checkins)) checkins[k] = [...new Set(v)].sort();
  for (const [k, v] of Object.entries(incoming.checkins)) {
    const merged = new Set([...(checkins[k] ?? []), ...v]);
    if (merged.size > 0) checkins[k] = [...merged].sort();
  }
  return { plans, checkins, settings: { ...local.settings } };
}

export function applyRestore(local: AppData, incoming: BackupPayload, mode: RestoreMode): AppData {
  return mode === 'merge' ? applyMerge(local, incoming) : applyOverwrite(local, incoming);
}
