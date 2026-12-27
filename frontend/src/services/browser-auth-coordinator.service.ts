import { env } from '../config/env';
import { TokenRefreshError } from './token-refresh.service';

// Non-secret coordination state. Never use this as proof of authentication.
export const BROWSER_AUTH_STORAGE_KEY = 'sms:browser-auth:session:v1';
export const BROWSER_AUTH_LOCK_NAME = 'sms:browser-auth:cookie:v1';

export type BrowserSessionMarker = Readonly<{
  generation: string;
  state: 'active' | 'blocked';
}>;

export class BrowserAuthCoordinationError extends Error {
  constructor(public readonly reason: 'UNAVAILABLE' | 'SESSION_CHANGED' | 'BLOCKED') {
    super({
      UNAVAILABLE: 'Browser session coordination is unavailable.',
      SESSION_CHANGED: 'Authentication session has changed.',
      BLOCKED: 'Sign in again to continue.',
    }[reason]);
    this.name = 'BrowserAuthCoordinationError';
  }
}

const unavailable = () => new BrowserAuthCoordinationError('UNAVAILABLE');

function readMarker(): BrowserSessionMarker | null {
  try {
    const raw = window.localStorage.getItem(BROWSER_AUTH_STORAGE_KEY);
    if (raw === null) return null;
    const marker: unknown = JSON.parse(raw);
    if (
      typeof marker !== 'object' || marker === null ||
      !('generation' in marker) || typeof marker.generation !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(marker.generation) ||
      !('state' in marker) || (marker.state !== 'active' && marker.state !== 'blocked')
    ) throw unavailable();
    return Object.freeze({ generation: marker.generation, state: marker.state });
  } catch {
    throw unavailable();
  }
}

function equal(a: BrowserSessionMarker | null, b: BrowserSessionMarker | null): boolean {
  return a === null || b === null
    ? a === b
    : a.generation === b.generation && a.state === b.state;
}

function assertCurrent(expected: BrowserSessionMarker | null): void {
  if (!equal(readMarker(), expected)) throw new BrowserAuthCoordinationError('SESSION_CHANGED');
}

function requireActive(marker: BrowserSessionMarker | null): asserts marker is BrowserSessionMarker {
  if (marker?.state !== 'active') throw new BrowserAuthCoordinationError('BLOCKED');
}

// Only called inside the exclusive lock; write non-secret fields explicitly.
function publish(state: BrowserSessionMarker['state']): BrowserSessionMarker {
  try {
    const marker = Object.freeze({ generation: crypto.randomUUID(), state });
    window.localStorage.setItem(BROWSER_AUTH_STORAGE_KEY, JSON.stringify(marker));
    assertCurrent(marker);
    return marker;
  } catch {
    throw unavailable();
  }
}

async function exclusive<T>(
  expected: BrowserSessionMarker | null,
  work: () => Promise<T>
): Promise<T> {
  if (env.ENABLE_MOCK_AUTH || typeof navigator === 'undefined' ||
      !navigator.locks || typeof navigator.locks.request !== 'function') {
    throw unavailable();
  }
  // Snapshot the caller's intent. After waiting, an old intent must not touch
  // the new cookie. Do not invoke another coordinator operation inside work.
  const snapshot = expected && { ...expected };
  return navigator.locks.request(BROWSER_AUTH_LOCK_NAME, { mode: 'exclusive' }, async () => {
    assertCurrent(snapshot);
    return work();
  });
}

export const browserAuthCoordinator = {
  read: readMarker,

  isCurrent(marker: BrowserSessionMarker | null): boolean {
    try { return equal(readMarker(), marker); } catch { return false; }
  },

  // A fresh login always changes generation, even for the same account.
  // Block restoration BEFORE dispatch; if login fails or the tab disappears,
  // the prior cookie is not silently restored by another tab.
  login<T>(expected: BrowserSessionMarker | null, perform: () => Promise<T>,
    commit?: (marker: BrowserSessionMarker, value: T) => Promise<void>) {
    return exclusive(expected, async () => {
      const barrier = publish('blocked');
      const value = await perform();
      assertCurrent(barrier);
      const marker = publish('active');
      if (commit) {
        try { await commit(marker, value); }
        catch (error) {
          assertCurrent(marker);
          publish('blocked');
          throw error;
        }
      }
      return { marker, value };
    });
  },

  // Use for both initial restoration and runtime refresh.
  // Caller must verify the returned identity and local session revision.
  refresh<T>(expected: BrowserSessionMarker | null, perform: () => Promise<T>) {
    return exclusive(expected, async () => {
      requireActive(expected);
      try {
        const value = await perform();
        assertCurrent(expected);
        return value;
      } catch (error) {
        if (error instanceof TokenRefreshError && error.reason === 'INVALID_SESSION') {
          assertCurrent(expected);
          publish('blocked');
        }
        throw error;
      }
    });
  },

  // Block access to the old cookie before dispatch, even if revocation
  // cannot be confirmed. Never invoke perform when the intent is stale.
  logout<T>(expected: BrowserSessionMarker | null, perform: () => Promise<T>) {
    return exclusive(expected, async () => {
      requireActive(expected);
      const barrier = publish('blocked');
      const value = await perform();
      assertCurrent(barrier);
      return value;
    });
  },

  // Password change and logout-all require the current access token.
  // Only proven non-mutating failures may retain the active marker.
  revoke<T>(
    expected: BrowserSessionMarker | null,
    perform: () => Promise<T>,
    isDefinitiveNonMutatingFailure: (error: unknown) => boolean
  ) {
    return exclusive(expected, async () => {
      requireActive(expected);
      let value: T;
      try {
        value = await perform();
      } catch (error) {
        assertCurrent(expected);
        if (!isDefinitiveNonMutatingFailure(error)) publish('blocked');
        throw error;
      }
      assertCurrent(expected);
      publish('blocked');
      return value;
    });
  },

  // Storage events notify other same-origin tabs; initiating tab must
  // reconcile its own state from the operation result.
  subscribe(onChange: (marker: BrowserSessionMarker | null) => void): () => void {
    const handler = (event: StorageEvent) => {
      if (event.key !== null && event.key !== BROWSER_AUTH_STORAGE_KEY) return;
      let marker: BrowserSessionMarker | null;
      try {
        if (event.storageArea !== null && event.storageArea !== window.localStorage) return;
        marker = readMarker();
      } catch {
        marker = null; // fail closed if the coordination state is unreadable
      }
      // Read the latest marker instead of trusting delayed event.newValue.
      onChange(marker);
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  },
};
