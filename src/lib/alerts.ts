import { setAlerts } from './store';

/**
 * Edition alerts. With no server to push from, the service worker asks the browser for periodic
 * background syncs (installed Chrome / Edge); each one checks for a newer edition and notifies.
 * Where that is missing (iOS, Firefox) the toggle says so rather than pretending.
 */
type PeriodicSync = { register(tag: string, o: { minInterval: number }): Promise<void>; unregister(tag: string): Promise<void> };

export const alertsPossible = () => 'Notification' in window && 'serviceWorker' in navigator;

const sync = async () => (await navigator.serviceWorker.ready.catch(() => null)) as (ServiceWorkerRegistration & { periodicSync?: PeriodicSync }) | null;

export async function alertsAvailable(): Promise<boolean> {
  return alertsPossible() && !!(await sync())?.periodicSync;
}

export async function enableAlerts(): Promise<'on' | 'denied' | 'unsupported'> {
  if (!alertsPossible()) return 'unsupported';
  const reg = await sync();
  if (!reg?.periodicSync) return 'unsupported';
  const ok = Notification.permission === 'granted' || (await Notification.requestPermission()) === 'granted';
  if (!ok) return 'denied';
  try {
    await reg.periodicSync.register('dt-edition', { minInterval: 6 * 3600_000 });
  } catch {
    return 'unsupported'; // the browser has not allowed it for this site (not installed, or low engagement)
  }
  setAlerts(true);
  return 'on';
}

export async function disableAlerts() {
  setAlerts(false);
  try {
    await (await sync())?.periodicSync?.unregister('dt-edition');
  } catch {
    /* nothing registered */
  }
}

/** The page tells the worker which edition it has shown, so only a newer one notifies. */
export function tellSeen(date: string) {
  navigator.serviceWorker?.controller?.postMessage({ type: 'seen', date });
}
