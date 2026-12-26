import { PI_CONFIG } from '../config/gameConfig.js';

const USER_STORAGE_KEY = 'jewel_vault_pi_user_v1';
const PENDING_PAYMENT_KEY = 'jewel_vault_pending_pi_payment_v1';

/**
 * Lightweight Pi Network authentication client wrapping the global `window.Pi` SDK.
 * Supports configurable sandbox mode, `['username', 'payments']` scopes,
 * incomplete payment tracking, and graceful guest fallback outside Pi Browser.
 */
class PiAuthService {
  constructor() {
    this.initialized = false;
    this.loading = false;
    this.user = this._loadStoredUser();
    this.lastIncompletePayment = this._loadPendingPayment();
    this.lastError = '';
    this.listeners = new Set();
  }

  _getStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
      if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
        return globalThis.localStorage;
      }
    } catch {
      return null;
    }
    return null;
  }

  _getPiSdk() {
    if (typeof window !== 'undefined' && window.Pi) return window.Pi;
    if (typeof globalThis !== 'undefined' && globalThis.Pi) return globalThis.Pi;
    return null;
  }

  _sanitizeUsername(raw) {
    if (typeof raw !== 'string') return '';
    return raw.trim().slice(0, 64);
  }

  _loadStoredUser() {
    const storage = this._getStorage();
    if (!storage) return null;
    try {
      const raw = storage.getItem(USER_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const username = this._sanitizeUsername(parsed?.username);
      if (!username) return null;
      return {
        uid: typeof parsed.uid === 'string' ? parsed.uid.slice(0, 128) : '',
        username,
      };
    } catch {
      return null;
    }
  }

  _saveStoredUser(user) {
    const storage = this._getStorage();
    if (!storage) return;
    try {
      if (user) {
        storage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      } else {
        storage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or private-mode restrictions.
    }
  }

  _loadPendingPayment() {
    const storage = this._getStorage();
    if (!storage) return null;
    try {
      const raw = storage.getItem(PENDING_PAYMENT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _savePendingPayment(payment) {
    const storage = this._getStorage();
    if (!storage) return;
    try {
      if (payment) {
        storage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(payment));
      } else {
        storage.removeItem(PENDING_PAYMENT_KEY);
      }
    } catch {
      // Ignore storage restrictions.
    }
  }

  _notify() {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch {
        // Prevent listener errors from breaking auth state transitions.
      }
    });
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getState() {
    return {
      user: this.user ? { ...this.user } : null,
      loading: this.loading,
      lastError: this.lastError,
      sdkAvailable: this.isSdkAvailable(),
      sandbox: Boolean(PI_CONFIG.sandbox),
      hasIncompletePayment: Boolean(this.lastIncompletePayment),
    };
  }

  getUser() {
    return this.user ? { ...this.user } : null;
  }

  isAuthenticated() {
    return Boolean(this.user && this.user.username);
  }

  isSdkAvailable() {
    const pi = this._getPiSdk();
    return Boolean(pi && typeof pi.init === 'function' && typeof pi.authenticate === 'function');
  }

  init() {
    if (this.initialized) return true;
    const pi = this._getPiSdk();
    if (!pi || typeof pi.init !== 'function') return false;
    try {
      pi.init({
        version: PI_CONFIG.version,
        sandbox: Boolean(PI_CONFIG.sandbox),
      });
      this.initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  handleIncompletePayment(payment) {
    if (!payment || typeof payment !== 'object') return;
    const record = {
      identifier: typeof payment.identifier === 'string' ? payment.identifier.slice(0, 160) : '',
      amount: typeof payment.amount === 'number' ? payment.amount : null,
      memo: typeof payment.memo === 'string' ? payment.memo.slice(0, 200) : '',
      status: payment.status && typeof payment.status === 'object' ? { ...payment.status } : {},
      recordedAt: new Date().toISOString(),
    };
    this.lastIncompletePayment = record;
    this._savePendingPayment(record);
    this._notify();

    // Notify Vercel serverless /api/incomplete endpoint asynchronously
    const endpoint = PI_CONFIG.apiEndpoints?.incomplete || '/api/incomplete';
    try {
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment: record }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && data.success && data.status === 'completed') {
            this.clearIncompletePayment();
          }
        })
        .catch(() => {
          // Graceful fallback when running offline or in non-serverless dev
        });
    } catch {
      // Ignore network dispatch errors
    }
  }

  clearIncompletePayment() {
    this.lastIncompletePayment = null;
    this._savePendingPayment(null);
    this._notify();
  }

  /**
   * Helper to execute Pi payments using the Vercel /api endpoints
   * for server-side approval and completion.
   */
  async createPayment(paymentData, userCallbacks = {}) {
    const pi = this._getPiSdk();
    if (!pi || typeof pi.createPayment !== 'function') {
      return { ok: false, error: 'Pi SDK createPayment unavailable' };
    }

    const approveEndpoint = PI_CONFIG.apiEndpoints?.approve || '/api/approve';
    const completeEndpoint = PI_CONFIG.apiEndpoints?.complete || '/api/complete';

    return new Promise((resolve) => {
      try {
        pi.createPayment(paymentData, {
          onReadyForServerApproval: async (paymentId) => {
            try {
              const res = await fetch(approveEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paymentId }),
              });
              const data = await res.json();
              if (userCallbacks.onReadyForServerApproval) {
                userCallbacks.onReadyForServerApproval(paymentId, data);
              }
            } catch (err) {
              if (userCallbacks.onError) userCallbacks.onError(err);
            }
          },
          onReadyForServerCompletion: async (paymentId, txid) => {
            try {
              const res = await fetch(completeEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paymentId, txid }),
              });
              const data = await res.json();
              if (userCallbacks.onReadyForServerCompletion) {
                userCallbacks.onReadyForServerCompletion(paymentId, txid, data);
              }
              resolve({ ok: true, paymentId, txid, result: data });
            } catch (err) {
              if (userCallbacks.onError) userCallbacks.onError(err);
              resolve({ ok: false, error: err });
            }
          },
          onCancel: (paymentId) => {
            if (userCallbacks.onCancel) userCallbacks.onCancel(paymentId);
            resolve({ ok: false, cancelled: true, paymentId });
          },
          onError: (error, payment) => {
            if (userCallbacks.onError) userCallbacks.onError(error, payment);
            resolve({ ok: false, error, payment });
          },
        });
      } catch (err) {
        resolve({ ok: false, error: err });
      }
    });
  }


  async authenticate() {
    if (this.loading) {
      return { ok: false, reason: 'busy', message: 'Sign-in already in progress.' };
    }

    this.lastError = '';
    const pi = this._getPiSdk();
    if (!pi || typeof pi.authenticate !== 'function') {
      this.lastError = 'Open in Pi Browser to sign in — guests can play anytime.';
      this._notify();
      return { ok: false, reason: 'sdk_unavailable', message: this.lastError };
    }

    this.init();
    this.loading = true;
    this._notify();

    try {
      const authResult = await pi.authenticate(
        ['username', 'payments'],
        (payment) => this.handleIncompletePayment(payment)
      );

      const username = this._sanitizeUsername(authResult?.user?.username);
      if (!username) {
        this.lastError = 'Could not read your Pi username. Please try again.';
        this.loading = false;
        this._notify();
        return { ok: false, reason: 'invalid_user', message: this.lastError };
      }

      const nextUser = {
        uid: typeof authResult?.user?.uid === 'string' ? authResult.user.uid.slice(0, 128) : '',
        username,
      };
      this.user = nextUser;
      this._saveStoredUser(nextUser);
      this.lastError = '';
      this.loading = false;
      this._notify();
      return { ok: true, user: { ...nextUser } };
    } catch {
      this.lastError = 'Sign-in cancelled or unavailable. You can play as a guest.';
      this.loading = false;
      this._notify();
      return { ok: false, reason: 'auth_failed', message: this.lastError };
    }
  }

  signOut() {
    this.user = null;
    this.lastError = '';
    this._saveStoredUser(null);
    this._notify();
  }
}

export const piAuth = new PiAuthService();
