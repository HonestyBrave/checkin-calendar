import { loadData, saveData } from '../core/store';

/** 全局唯一的数据对象（启动时从 localStorage 读取） */
export const appData = loadData();

export function persist(): void {
  saveData(appData);
}
