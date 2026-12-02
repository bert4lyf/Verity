import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createConnectivityMonitor } from './connectivity';

type EventSourceHarness = {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
  dispatch(type: string): void;
};

function createEventSource(): EventSourceHarness {
  const listeners = new Map<string, Set<() => void>>();
  return {
    addEventListener(type, listener) {
      const callbacks = listeners.get(type) ?? new Set<() => void>();
      callbacks.add(listener);
      listeners.set(type, callbacks);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    dispatch(type) {
      listeners.get(type)?.forEach((listener) => listener());
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('connectivity monitor', () => {
  it('uses the browser online signal at startup and on online/offline events', () => {
    const windowTarget = createEventSource();
    const documentTarget = {
      ...createEventSource(),
      visibilityState: 'visible',
    };
    let online = false;
    const monitor = createConnectivityMonitor({
      isOnline: () => online,
      observePendingWork: () => () => undefined,
      windowTarget,
      documentTarget,
    });
    const states: string[] = [];

    monitor.subscribe((state) => states.push(state));
    monitor.start();
    online = true;
    windowTarget.dispatch('online');
    online = false;
    windowTarget.dispatch('offline');

    expect(states).toEqual(['offline', 'online', 'offline']);
    monitor.stop();
  });

  it('detects an online change without an online event while work is pending', () => {
    vi.useFakeTimers();
    const windowTarget = createEventSource();
    const documentTarget = {
      ...createEventSource(),
      visibilityState: 'visible',
    };
    let online = false;
    let notifyPending: ((pending: boolean) => void) | undefined;
    const states: string[] = [];
    const monitor = createConnectivityMonitor({
      isOnline: () => online,
      observePendingWork: (listener) => {
        notifyPending = listener;
        return () => {
          notifyPending = undefined;
        };
      },
      windowTarget,
      documentTarget,
      intervalMs: 5_000,
    });

    monitor.subscribe((state) => states.push(state));
    monitor.start();
    notifyPending?.(true);
    online = true;
    vi.advanceTimersByTime(5_000);

    expect(states).toEqual(['offline', 'online']);
    monitor.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('triggers a connectivity check on focus and visibility changes', () => {
    const windowTarget = createEventSource();
    const documentEvents = createEventSource();
    const documentTarget = {
      ...documentEvents,
      visibilityState: 'visible',
    };
    let online = false;
    const states: string[] = [];
    const monitor = createConnectivityMonitor({
      isOnline: () => online,
      observePendingWork: () => () => undefined,
      windowTarget,
      documentTarget,
    });

    monitor.subscribe((state) => states.push(state));
    monitor.start();
    online = true;
    windowTarget.dispatch('focus');
    documentTarget.visibilityState = 'hidden';
    documentEvents.dispatch('visibilitychange');
    online = false;
    documentTarget.visibilityState = 'visible';
    documentEvents.dispatch('visibilitychange');

    expect(states).toEqual(['offline', 'online', 'offline']);
    monitor.stop();
  });

  it('clears the polling timer when work ends or the page is hidden', () => {
    vi.useFakeTimers();
    const windowTarget = createEventSource();
    const documentEvents = createEventSource();
    const documentTarget = {
      ...documentEvents,
      visibilityState: 'visible',
    };
    let notifyPending: ((pending: boolean) => void) | undefined;
    const monitor = createConnectivityMonitor({
      isOnline: () => true,
      observePendingWork: (listener) => {
        notifyPending = listener;
        return () => {
          notifyPending = undefined;
        };
      },
      windowTarget,
      documentTarget,
    });

    monitor.start();
    notifyPending?.(true);
    expect(vi.getTimerCount()).toBe(1);
    documentTarget.visibilityState = 'hidden';
    documentEvents.dispatch('visibilitychange');
    expect(vi.getTimerCount()).toBe(0);
    documentTarget.visibilityState = 'visible';
    documentEvents.dispatch('visibilitychange');
    expect(vi.getTimerCount()).toBe(1);
    notifyPending?.(false);
    expect(vi.getTimerCount()).toBe(0);
    monitor.stop();
  });
});
