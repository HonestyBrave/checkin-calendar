export type Repeat =
  | { type: 'daily' }
  | { type: 'workdays' }
  | { type: 'custom'; days: number[] };

export interface Plan {
  id: string;
  name: string;
  emoji: string;
  color: string;
  repeat: Repeat;
  createdAt: string;
  archived: boolean;
}

export interface Settings {
  backupEmail: string;
  lastBackupAt: string | null;
  showCountdown: boolean;
  countdownBg: string;
}

export interface AppData {
  plans: Plan[];
  checkins: Record<string, string[]>;
  settings: Settings;
}

export interface BackupPayload {
  v: 1;
  at: string;
  plans: Plan[];
  checkins: Record<string, string[]>;
}

export type RestoreMode = 'overwrite' | 'merge';
