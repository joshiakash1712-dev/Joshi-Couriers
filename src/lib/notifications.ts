import { ParcelItem, ParcelStatus } from '../types';

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): BrowserNotificationPermission {
  if (!isBrowserNotificationSupported()) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function isAlertTargetStatus(status: ParcelStatus): 'picked' | 'delivered' | null {
  if (
    status === 'picked' ||
    status === 'picked_up' ||
    status === 'in_transit' ||
    status === 'arrived_partur' ||
    status === 'out_for_delivery'
  ) {
    return 'picked';
  }
  if (status === 'delivered' || status === 'shipped') {
    return 'delivered';
  }
  return null;
}

export function buildParcelNotificationCopy(
  parcel: ParcelItem,
  target: 'picked' | 'delivered'
): { title: string; body: string } {
  if (target === 'picked') {
    return {
      title: `Parcel Picked Up: ${parcel.id}`,
      body: `Your parcel for ${parcel.receiverName} (${parcel.toCity}) has been picked up by Joshi Couriers.`,
    };
  }
  return {
    title: `Parcel Delivered: ${parcel.id}`,
    body: `Your parcel to ${parcel.receiverName} (${parcel.toCity}) has been delivered safely.`,
  };
}

export function sendBrowserNotification(
  title: string,
  options?: NotificationOptions
): Notification | null {
  if (!isBrowserNotificationSupported() || Notification.permission !== 'granted') {
    return null;
  }
  try {
    const notification = new Notification(title, {
      badge: '/favicon.ico',
      icon: '/favicon.ico',
      ...options,
    });
    notification.onclick = () => {
      if (typeof window !== 'undefined') {
        window.focus();
      }
      notification.close();
    };
    return notification;
  } catch (err) {
    console.warn('Browser notification dispatch notice:', err);
    return null;
  }
}
