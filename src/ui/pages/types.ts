export interface AppContext {
  /** 保存数据到 localStorage（不触发页面重绘） */
  save(): void;
  /** 切换路由（hash） */
  navigate(hash: string): void;
}

export interface PlanDetailParams {
  id: string;
}

export interface PlanFormParams {
  mode: 'create' | 'edit';
  id?: string;
}

export interface RestoreParams {
  autoFile?: boolean;
}

export type Cleanup = () => void;
