import type { AlertKind, AlertPermission } from '../domain/types';

const NOTIFICATION_ICON_BY_KIND: Record<AlertKind, string> = {
  low: '/icons/notification-low.png',
  empty: '/icons/notification-empty.png',
};
const NOTIFICATION_TAG_BY_KIND: Record<AlertKind, string> = {
  low: 'body-fuel-low',
  empty: 'body-fuel-empty',
};
const BADGE_URL = '/icons/badge-72.png';
const fallbackNotifications = new Map<AlertKind, Notification>();

type ExtendedNotificationOptions = NotificationOptions & {
  vibrate?: number[];
  renotify?: boolean;
};

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function readNotificationPermission(): AlertPermission {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<AlertPermission> {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return readNotificationPermission();
  }
}

export function alertNotificationIcon(kind: AlertKind): string {
  return NOTIFICATION_ICON_BY_KIND[kind];
}

export function alertNotificationTag(kind: AlertKind): string {
  return NOTIFICATION_TAG_BY_KIND[kind];
}

export function alertNotificationCopy(kind: AlertKind, fuel: number): { title: string; body: string } {
  if (kind === 'empty') {
    return {
      title: 'Fuel empty — Body Fuel',
      body: 'Your tank is empty. Refuel now.',
    };
  }
  return {
    title: 'Low fuel — Body Fuel',
    body: `Fuel is at ${Math.max(1, Math.round(fuel))}%. Refuel soon.`,
  };
}

/** Send a local push notification through the service worker (or Notification fallback). */
export async function sendFuelNotification(kind: AlertKind, fuel: number): Promise<boolean> {
  if (readNotificationPermission() !== 'granted') return false;

  const { title, body } = alertNotificationCopy(kind, fuel);
  const options: ExtendedNotificationOptions = {
    body,
    icon: alertNotificationIcon(kind),
    badge: BADGE_URL,
    tag: alertNotificationTag(kind),
    renotify: true,
    requireInteraction: kind === 'empty',
    data: { url: '/', kind },
    vibrate: kind === 'empty' ? [250, 100, 250, 100, 450] : [100, 60, 100],
  };

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fall through to the page-level Notification API.
  }

  try {
    fallbackNotifications.get(kind)?.close();
    const notification = new Notification(title, options);
    fallbackNotifications.set(kind, notification);
    notification.addEventListener('close', () => {
      if (fallbackNotifications.get(kind) === notification) {
        fallbackNotifications.delete(kind);
      }
    });
    return true;
  } catch {
    return false;
  }
}

/** Dismiss any existing notifications for the given alert kinds. */
export async function closeFuelNotifications(kinds: AlertKind[]): Promise<void> {
  if (kinds.length === 0) return;

  for (const kind of kinds) {
    fallbackNotifications.get(kind)?.close();
    fallbackNotifications.delete(kind);
  }

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return;

    await Promise.all(
      kinds.map(async (kind) => {
        const tag = alertNotificationTag(kind);
        let notifications: readonly Notification[];
        try {
          notifications = await registration.getNotifications({ tag });
        } catch {
          notifications = await registration.getNotifications();
        }
        for (const notification of notifications) {
          if (notification.tag === tag) notification.close();
        }
      }),
    );
  } catch {
    // Notification cleanup should never interfere with refueling.
  }
}
