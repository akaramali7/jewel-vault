import { PI_CONFIG } from '../config/gameConfig.js';

const USER_STORAGE_KEY = 'jewel_vault_pi_user_v1';
const PENDING_PAYMENT_KEY = 'jewel_vault_pending_pi_payment_v1';
const PI_SCOPES = ['username', 'payments'];

function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  if (typeof err === 'string') return err.trim().slice(0, 180) || fallback;
  if (typeof err.message === 'string' && err.message.trim()) return err.message.trim().slice(0, 180);
  if (typeof err.error === 'string' && err.error.trim()) return err.error.trim().slice(0, 180);
  return fallback;
}

async function readJsonSafe(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.slice(0, 160) };
  }
}

/**
 * Lightweight Pi Network authentication and payment client wrapping `window.Pi`.
 * Always requests `['username', 'payments']` scopes (including automatic sign-in
 * for returning users) and enforces server-side approval and completion via `/api`.
 */
class PiAuthService {
  constructor() {
    this.initialized = false;
    this.loading = false;
    this.sessionAuthenticated = false;
    this.autoAuthAttempted = false;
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
      sessionAuthenticated: this.sessionAuthenticated,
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

  isSessionAuthenticated() {
    return Boolean(this.sessionAuthenticated && this.user && this.user.username);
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

    const endpoint = PI_CONFIG.apiEndpoints?.incomplete || '/api/incomplete';
    try {
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment: record }),
      })
        .then((res) => (res.ok ? readJsonSafe(res) : null))
        .then((data) => {
          if (data && data.success && (data.status === 'completed' || data.status === 'cancelled')) {
            this.clearIncompletePayment();
          }
        })
        .catch(() => {
          // Graceful fallback when running offline or in non-serverless dev.
        });
    } catch {
      // Ignore network dispatch errors.
    }
  }

  clearIncompletePayment() {
    this.lastIncompletePayment = null;
    this._savePendingPayment(null);
    this._notify();
  }

  /**
   * Automatically re-authenticates returning users so the current Pi Browser
   * session holds both `username` and `payments` scopes.
   */
  autoAuthenticateIfReturning() {
    if (!this.isAuthenticated() || this.sessionAuthenticated || this.autoAuthAttempted) {
      return null;
    }
    if (!this.isSdkAvailable()) {
      return null;
    }
    this.autoAuthAttempted = true;
    return this.authenticate();
  }

  /**
   * Executes a Pi payment with strict server-side approval and completion via `/api`.
   * Resolves `{ ok: true, ... }` ONLY after `/api/complete` confirms success.
   */
  async createPayment(paymentData, userCallbacks = {}) {
    this.init();
    const pi = this._getPiSdk();
    if (!pi || typeof pi.createPayment !== 'function') {
      const message = 'Open in Pi Browser to complete Pi payments.';
      return { ok: false, stage: 'sdk_unavailable', message, error: message };
    }

    const approveEndpoint = PI_CONFIG.apiEndpoints?.approve || '/api/approve';
    const completeEndpoint = PI_CONFIG.apiEndpoints?.complete || '/api/complete';

    return new Promise((resolve) => {
      let settled = false;
      const finish = (payload) => {
        if (settled) return;
        settled = true;
        resolve(payload);
      };

      try {
        pi.createPayment(paymentData, {
          onReadyForServerApproval: async (paymentId) => {
            if (settled) return;
            try {
              const res = await fetch(approveEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paymentId }),
              });
              const data = await readJsonSafe(res);
              if (!res.ok || data?.success === false) {
                const msg = extractErrorMessage(
                  data,
                  `Payment approval failed (HTTP ${res.status}).`
                );
                if (userCallbacks.onError) userCallbacks.onError(new Error(msg));
                finish({ ok: false, stage: 'approve', message: msg, error: msg, paymentId });
                return;
              }
              if (userCallbacks.onReadyForServerApproval) {
                userCallbacks.onReadyForServerApproval(paymentId, data);
              }
            } catch (err) {
              const msg = extractErrorMessage(err, 'Could not reach server to approve payment.');
              if (userCallbacks.onError) userCallbacks.onError(err);
              finish({ ok: false, stage: 'approve', message: msg, error: err, paymentId });
            }
          },
          onReadyForServerCompletion: async (paymentId, txid) => {
            if (settled) return;
            try {
              const res = await fetch(completeEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ paymentId, txid }),
              });
              const data = await readJsonSafe(res);
              if (!res.ok || data?.success !== true) {
                const msg = extractErrorMessage(
                  data,
                  `Payment completion failed (HTTP ${res.status}).`
                );
                if (userCallbacks.onError) userCallbacks.onError(new Error(msg));
                finish({ ok: false, stage: 'complete', message: msg, error: msg, paymentId, txid });
                return;
              }
              if (userCallbacks.onReadyForServerCompletion) {
                userCallbacks.onReadyForServerCompletion(paymentId, txid, data);
              }
              finish({ ok: true, paymentId, txid, result: data });
            } catch (err) {
              const msg = extractErrorMessage(err, 'Could not reach server to complete payment.');
              if (userCallbacks.onError) userCallbacks.onError(err);
              finish({ ok: false, stage: 'complete', message: msg, error: err, paymentId, txid });
            }
          },
          onCancel: (paymentId) => {
            if (userCallbacks.onCancel) userCallbacks.onCancel(paymentId);
            finish({ ok: false, cancelled: true, message: 'Payment cancelled.', paymentId });
          },
          onError: (error, payment) => {
            const msg = extractErrorMessage(error, 'Payment failed. Please try again.');
            if (userCallbacks.onError) userCallbacks.onError(error, payment);
            finish({ ok: false, stage: 'sdk', message: msg, error, payment });
          },
        });
      } catch (err) {
        const msg = extractErrorMessage(err, 'Could not start Pi payment.');
        finish({ ok: false, stage: 'sdk', message: msg, error: err });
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
        [...PI_SCOPES],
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
      this.sessionAuthenticated = true;
      this._saveStoredUser(nextUser);
      this.lastError = '';
      this.loading = false;
      this._notify();
      return { ok: true, user: { ...nextUser } };
    } catch (err) {
      const detail = extractErrorMessage(err, '');
      this.lastError = detail
        ? `Pi sign-in failed: ${detail}`
        : 'Sign-in cancelled or unavailable. You can play as a guest.';
      this.sessionAuthenticated = false;
      this.loading = false;
      this._notify();
      return { ok: false, reason: 'auth_failed', message: this.lastError };
    }
  }

  signOut() {
    this.user = null;
    this.sessionAuthenticated = false;
    this.autoAuthAttempted = false;
    this.lastError = '';
    this._saveStoredUser(null);
    this._notify();
  }
}

export const piAuth = new PiAuthService();
