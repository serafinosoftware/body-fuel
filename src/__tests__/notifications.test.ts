import { describe, expect, it } from 'vitest';
import {
  alertNotificationCopy,
  alertNotificationIcon,
} from '../services/notifications';

describe('notification content', () => {
  it('uses a colored state icon for each alert kind', () => {
    expect(alertNotificationIcon('low')).toBe('/icons/notification-low.png');
    expect(alertNotificationIcon('empty')).toBe('/icons/notification-empty.png');
  });

  it('keeps the low-fuel notification copy', () => {
    expect(alertNotificationCopy('low', 14.6)).toEqual({
      title: 'Low fuel — Body Fuel',
      body: 'Fuel is at 15%. Refuel soon.',
    });
  });
});
