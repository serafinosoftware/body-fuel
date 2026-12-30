import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  alertNotificationCopy,
  alertNotificationIcon,
  closeFuelNotifications,
  sendFuelNotification,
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

describe('closing notifications', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('closes only matching notification tags', async () => {
    const closed: string[] = [];
    const notifications = [
      { tag: 'body-fuel-empty', close: () => closed.push('empty') },
      { tag: 'body-fuel-low', close: () => closed.push('low') },
      { tag: 'other', close: () => closed.push('other') },
    ];
    const registration = {
      getNotifications: vi.fn(async (options?: { tag?: string }) =>
        notifications.filter((item) => !options?.tag || item.tag === options.tag),
      ),
    };
    vi.stubGlobal('navigator', {
      serviceWorker: {
        getRegistration: vi.fn(async () => registration),
      },
    });

    await closeFuelNotifications(['empty']);
    expect(closed).toEqual(['empty']);
    expect(registration.getNotifications).toHaveBeenCalledWith({ tag: 'body-fuel-empty' });

    closed.length = 0;
    await closeFuelNotifications(['empty', 'low']);
    expect(closed).toEqual(['empty', 'low']);
  });
});

describe('page-level notification fallback', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('closes tracked fallback notifications', async () => {
    const instances: Array<{ title: string; close: ReturnType<typeof vi.fn> }> = [];
    class FakeNotification {
      static permission: NotificationPermission = 'granted';
      title: string;
      close = vi.fn();

      constructor(title: string) {
        this.title = title;
        instances.push(this);
      }

      addEventListener() {}
    }

    vi.stubGlobal('Notification', FakeNotification);
    vi.stubGlobal('window', { Notification: FakeNotification });

    await expect(sendFuelNotification('empty', 0)).resolves.toBe(true);
    expect(instances).toHaveLength(1);

    await closeFuelNotifications(['empty']);
    expect(instances[0].close).toHaveBeenCalledOnce();
  });
});
