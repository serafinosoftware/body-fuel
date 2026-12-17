import type { ActionKind, FuelAction, PresetId } from './types';

export const APP_NAME = 'Body Fuel';
export const STORAGE_KEY = 'body-fuel:state:v1';

export const FUEL_CAPACITY = 100;
export const LOW_FUEL_THRESHOLD = 20;
/** The gauge shows fuel as whole bars only, never a continuous percentage. */
export const FUEL_BAR_COUNT = 10;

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

type PresetActionSeed = Omit<FuelAction, 'enabled'>;

export const PRESET_ACTION_SEEDS: PresetActionSeed[] = [
  {
    id: 'drink',
    kind: 'drink',
    name: 'Caffeine-free drink',
    icon: '💧',
    period: 'daily',
    target: 2,
  },
  {
    id: 'meal',
    kind: 'meal',
    name: 'Meal equivalent',
    icon: '🍽️',
    period: 'daily',
    target: 2,
  },
  {
    id: 'shower',
    kind: 'shower',
    name: 'Shower',
    icon: '🚿',
    period: 'weekly',
    target: 1,
  },
  {
    id: 'laundry',
    kind: 'laundry',
    name: 'Laundry',
    icon: '🧺',
    period: 'weekly',
    target: 1,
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
  '🙏',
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
