import type { ActionKind, FuelAction, Period, PresetId } from './types';

export const APP_NAME = 'Body Fuel';
export const STORAGE_KEY = 'body-fuel:state:v1';

export const FUEL_CAPACITY = 100;
export const LOW_FUEL_THRESHOLD = 20;

/** Base burn across the day. */
export const DAILY_DRAIN_PERCENT = 16;
/** Extra burn spread across the week. */
export const WEEKLY_DRAIN_PERCENT = 14;
/** 16% daily + 14% weekly = 18% per day. */
export const DRAIN_PER_DAY = DAILY_DRAIN_PERCENT + WEEKLY_DRAIN_PERCENT / 7;
export const DAY_MS = 86_400_000;
export const DRAIN_PER_MS = DRAIN_PER_DAY / DAY_MS;

export const MAX_ACTION_TARGET = 12;
export const MAX_ACTIONS = 12;

/**
 * Official safety warning color: ISO 3864-4 / RAL 1003 Signal Yellow.
 * Used for every low-fuel warning surface.
 */
export const WARNING_COLOR = '#F9A900';
/** ISO 3864-4 / RAL 3001 Signal Red, used for the empty-tank state. */
export const DANGER_COLOR = '#9B2423';

export const DEFAULT_TARGET_BY_KIND: Record<ActionKind, number> = {
  drink: 2,
  meal: 2,
  shower: 1,
  laundry: 1,
  custom: 1,
};

export const FUEL_BY_KIND: Record<ActionKind, number> = {
  drink: 6,
  meal: 12,
  shower: 10,
  laundry: 10,
  custom: 8,
};

export function defaultCustomFuel(period: Period): number {
  return period === 'weekly' ? 10 : 8;
}

type PresetActionSeed = Omit<FuelAction, 'enabled'>;

export const PRESET_ACTION_SEEDS: PresetActionSeed[] = [
  {
    id: 'drink',
    kind: 'drink',
    name: 'Caffeine-free drink',
    icon: '💧',
    period: 'daily',
    target: 2,
    fuel: FUEL_BY_KIND.drink,
  },
  {
    id: 'meal',
    kind: 'meal',
    name: 'Meal equivalent',
    icon: '🍽️',
    period: 'daily',
    target: 2,
    fuel: FUEL_BY_KIND.meal,
  },
  {
    id: 'shower',
    kind: 'shower',
    name: 'Shower',
    icon: '🚿',
    period: 'weekly',
    target: 1,
    fuel: FUEL_BY_KIND.shower,
  },
  {
    id: 'laundry',
    kind: 'laundry',
    name: 'Laundry',
    icon: '🧺',
    period: 'weekly',
    target: 1,
    fuel: FUEL_BY_KIND.laundry,
  },
];

export const PRESET_META: Record<
  PresetId,
  { name: string; summary: string; enabledKinds: ActionKind[] }
> = {
  critical: {
    name: 'Critical',
    summary: 'Drink + meal',
    enabledKinds: ['drink', 'meal'],
  },
  basics: {
    name: 'Basics',
    summary: 'Adds shower + laundry',
    enabledKinds: ['drink', 'meal', 'shower', 'laundry'],
  },
};

export const ACTION_ICON_CHOICES: string[] = [
  '💧',
  '🍽️',
  '🥤',
  '🍎',
  '🥪',
  '🍳',
  '💊',
  '🚿',
  '🧺',
  '🛏️',
  '🚶',
  '🧘',
  '😴',
  '🦷',
  '🧴',
  '🧹',
  '📞',
  '🌿',
  '🎧',
  '📖',
  '🏃',
  '💪',
  '🧠',
  '❤️',
];
