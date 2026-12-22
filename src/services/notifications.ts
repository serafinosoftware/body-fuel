import type { AlertKind, AlertPermission } from '../domain/types';

const NOTIFICATION_ICON_BY_KIND: Record<AlertKind, string> = {
  low: '/icons/notification-low.png',
  empty: '/icons/notification-empty.png',
};
const BADGE_URL = '/icons/badge-72.png';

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
    tag: `body-fuel-${kind}`,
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
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
