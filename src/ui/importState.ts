let pending: string | null = null;

/** 从 #import=<code> 链接进入时暂存备份码，交给恢复页预填 */
export function setPendingImport(code: string): void {
  pending = code;
}

export function takePendingImport(): string | null {
  const code = pending;
  pending = null;
  return code;
}
