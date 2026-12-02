import { liveQuery } from 'dexie';
import { db } from '../db';

export type ConnectivityState = 'online' | 'offline';

type EventSource = {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
  dispatchEvent?(type: ConnectivityState): void;
};

type VisibilityEventSource = EventSource & {
  readonly visibilityState: string;
};

type ConnectivityMonitorOptions = {
  observePendingWork?: (listener: (pending: boolean) => void) => () => void;
  windowTarget?: EventSource;
  documentTarget?: VisibilityEventSource;
  isOnline?: () => boolean;
  intervalMs?: number;
};

export const SYNC_STATUS_CHANNEL = 'shea-passport-sync-status';

export function isDeviceOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine;
}

function observePendingWork(listener: (pending: boolean) => void): () => void {
  const subscription = liveQuery(() =>
    db.batches.where('syncStatus').anyOf(['pending', 'syncing']).count(),
  ).subscribe({
    next: (count) => listener(count > 0),
    error: (error: unknown) => {
      console.error('Pending sync work query failed.', error);
    },
  });
  return () => subscription.unsubscribe();
}

function browserWindow(): EventSource | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return {
    addEventListener: (type, listener) =>
      window.addEventListener(type, listener),
    removeEventListener: (type, listener) =>
      window.removeEventListener(type, listener),
    dispatchEvent: (type) => window.dispatchEvent(new Event(type)),
  };
}

function browserDocument(): VisibilityEventSource | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  return {
    get visibilityState() {
      return document.visibilityState;
    },
    addEventListener: (type, listener) =>
      document.addEventListener(type, listener),
    removeEventListener: (type, listener) =>
      document.removeEventListener(type, listener),
  };
}

export function createConnectivityMonitor(
  options: ConnectivityMonitorOptions = {},
) {
  const observe = options.observePendingWork ?? observePendingWork;
  const windowTarget = options.windowTarget ?? browserWindow();
  const documentTarget = options.documentTarget ?? browserDocument();
  const online = options.isOnline ?? isDeviceOnline;
  const intervalMs = options.intervalMs ?? 5_000;
  const listeners = new Set<(state: ConnectivityState) => void>();

  let state: ConnectivityState = online() ? 'online' : 'offline';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopObserving: (() => void) | undefined;
  let pending = false;
  let started = false;

  function isVisible(): boolean {
    return documentTarget?.visibilityState !== 'hidden';
  }

  function check(emitBrowserEvent = false) {
    const next: ConnectivityState = online() ? 'online' : 'offline';
    if (next === state) {
      return;
    }
    state = next;
    for (const listener of listeners) {
      try {
        listener(next);
      } catch (error) {
        console.error('Connectivity subscriber failed.', error);
      }
    }
    if (emitBrowserEvent) {
      windowTarget?.dispatchEvent?.(next);
    }
  }

  function clearTimer() {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  function scheduleCheck() {
    clearTimer();
    if (!started || !pending || !isVisible()) {
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      check(true);
      scheduleCheck();
    }, intervalMs);
  }

  function updatePending(hasPending: boolean) {
    pending = hasPending;
    scheduleCheck();
  }

  function handleConnectivityEvent() {
    check();
  }

  function handleVisible() {
    if (isVisible()) {
      check(true);
      scheduleCheck();
    } else {
      clearTimer();
    }
  }

  function subscribe(listener: (next: ConnectivityState) => void) {
    listeners.add(listener);
    listener(state);
    return () => listeners.delete(listener);
  }

  function start() {
    if (started || !windowTarget || !documentTarget) {
      return;
    }
    started = true;
    windowTarget.addEventListener('online', handleConnectivityEvent);
    windowTarget.addEventListener('offline', handleConnectivityEvent);
    windowTarget.addEventListener('focus', handleVisible);
    documentTarget.addEventListener('visibilitychange', handleVisible);
    stopObserving = observe(updatePending);
    check();
  }

  function stop() {
    if (!started) {
      return;
    }
    started = false;
    windowTarget?.removeEventListener('online', handleConnectivityEvent);
    windowTarget?.removeEventListener('offline', handleConnectivityEvent);
    windowTarget?.removeEventListener('focus', handleVisible);
    documentTarget?.removeEventListener('visibilitychange', handleVisible);
    stopObserving?.();
    stopObserving = undefined;
    clearTimer();
  }

  return { start, stop, subscribe, check };
}

const appConnectivityMonitor = createConnectivityMonitor();

export function startConnectivityMonitor(): void {
  appConnectivityMonitor.start();
}

export function subscribeToConnectivity(
  listener: (state: ConnectivityState) => void,
): () => void {
  return appConnectivityMonitor.subscribe(listener);
}
