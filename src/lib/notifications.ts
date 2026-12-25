/**
 * Wrapper around the standard Browser Notifications API.
 * Only sends local OS/browser notifications when explicitly permitted by the user.
 */

export type BrowserNotifPermission = NotificationPermission | 'unsupported';

export function getBrowserNotifPermission(): BrowserNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotifPermission(): Promise<BrowserNotifPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  // Avoid interrupting users while they are actively looking at the app
  if (document.visibilityState === 'visible') return;
  try {
    new Notification(title, {
      body: body.slice(0, 140),
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'bussudjuntu-alert',
    });
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification
  }
}
