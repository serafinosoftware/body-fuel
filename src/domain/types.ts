export type Period = 'daily' | 'weekly';

export type FuelStatus = 'ok' | 'low' | 'empty';

export type PresetId = 'critical' | 'basics';

export type ActionKind = 'drink' | 'meal' | 'shower' | 'laundry' | 'custom';

export type AlertKind = 'low' | 'empty';

export interface FuelAction {
  id: string;
  kind: ActionKind;
  name: string;
  icon: string;
  enabled: boolean;
  period: Period;
  /** Minimum number of completions per period. */
  target: number;
  /** Fuel percentage added for each logged completion. */
  fuel: number;
}

export interface ActionLog {
  id: string;
  actionId: string;
  at: number;
}

export interface HistoryPoint {
  /** Local calendar day, formatted YYYY-MM-DD. */
  date: string;
  fuel: number;
}

export interface AlertState {
  lowNotified: boolean;
  emptyNotified: boolean;
}

export interface Settings {
  notificationsEnabled: boolean;
  toneEnabled: boolean;
}

export interface AppState {
  version: 1;
  fuel: number;
  lastUpdated: number;
  actions: FuelAction[];
  logs: ActionLog[];
  history: HistoryPoint[];
  settings: Settings;
  alerts: AlertState;
}

export interface FuelAlertEvent {
  kind: AlertKind;
  fuel: number;
}

export interface ActionDraft {
  name?: string;
  icon?: string;
  period?: Period;
  target?: number;
}

export interface TrendSummary {
  direction: 'up' | 'down' | 'steady' | 'insufficient';
  slopePerDay: number;
  totalChange: number;
  spanDays: number;
  dataPoints: number;
}

export interface ReportPoint {
  date: string;
  fuel: number | null;
}

export interface ConsistencyRow {
  actionId: string;
  name: string;
  icon: string;
  period: Period;
  target: number;
  met: number;
  total: number;
  rate: number;
  unit: 'days' | 'weeks';
}

export interface ReportSummary {
  rangeDays: number;
  points: ReportPoint[];
  trend: TrendSummary;
  averageFuel: number;
  lowDays: number;
  emptyDays: number;
  actionsLogged: number;
  onTargetDays: number;
  trackedDays: number;
  hasDailyActions: boolean;
  consistency: ConsistencyRow[];
}

export type AlertPermission = NotificationPermission | 'unsupported';

export type TabId = 'gauge' | 'report' | 'setup';

export type ReportRange = 7 | 30;
