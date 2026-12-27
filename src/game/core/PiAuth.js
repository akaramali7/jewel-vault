import { PI_CONFIG } from '../config/gameConfig.js';
import {
  getHeartItemById,
  getShopItemById,
  UNLIMITED_HEARTS_DURATION_MS,
} from '../config/shopConfig.js';
import { progressStore } from './ProgressStore.js';
import { t } from '../i18n/index.js';

const USER_STORAGE_KEY = 'jewel_vault_pi_user_v1';
const PENDING_PAYMENT_KEY = 'jewel_vault_pending_pi_payment_v1';
const GRANTED_PAYMENTS_KEY = 'jewel_vault_granted_payments_v1';
const MAX_GRANTED_PAYMENTS = 100;
const PI_SCOPES = ['username', 'payments'];

function extractErrorMessage(err, fallback = t('piErrors.generic')) {
  if (!err) return fallback;
  if (typeof err === 'string') return err.trim().slice(0, 180) || fallback;
  if (typeof err.message === 'string' && err.message.trim()) return err.message.trim().slice(0, 180);
  if (typeof err.error === 'string' && err.error.trim()) return err.error.trim().slice(0, 180);
  return fallback;
}

function formatPaymentError(err, fallbackKey = 'piErrors.paymentFailed', httpStatus = 0) {
  const raw = extractErrorMessage(err, '');
  const lower = raw.toLowerCase();
  const code = typeof err?.code === 'string' ? err.code.toLowerCase() : '';
  const status = httpStatus || err?.status || err?.response?.status || 0;

  if (lower.includes('wallet') && lower.includes('misconfigur')) {
    return t('piErrors.walletMisconfigured');
  }
  if (lower.includes('cancel')) {
    return t('piErrors.paymentCancelled');
  }
  if (code === 'invalid_item') {
    return t('shop.invalidItem');
  }
  if (code === 'invalid_amount' || code === 'item_mismatch') {
    return t('shop.invalidAmount');
  }
  if (
    status === 404 ||
    code === 'payment_not_found' ||
    /status code 404|http 404|\b404\b|not found/i.test(lower)
  ) {
    return t('piErrors.paymentNotFound');
  }
  if (
    /request failed with status code|network error|failed to fetch|pi api returned status/i.test(lower)
  ) {
    return t(fallbackKey);
  }
  if (!raw) {
    return t(fallbackKey);
  }
  return t(fallbackKey);
}

async function readJsonSafe(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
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
    this.grantedPayments = this._loadGrantedPayments();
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

  _loadGrantedPayments() {
    const storage = this._getStorage();
    if (!storage) return new Set();
    try {
      const raw = storage.getItem(GRANTED_PAYMENTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return new Set();
      return new Set(parsed.filter((id) => typeof id === 'string' && id.trim()));
    } catch {
      return new Set();
    }
  }

  _saveGrantedPayments() {
    const storage = this._getStorage();
    if (!storage) return;
    try {
      const list = Array.from(this.grantedPayments).slice(-MAX_GRANTED_PAYMENTS);
      storage.setItem(GRANTED_PAYMENTS_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage restrictions.
    }
  }

  hasGrantedPayment(paymentId) {
    if (typeof paymentId !== 'string' || !paymentId.trim()) return false;
    return this.grantedPayments.has(paymentId.trim());
  }

  markPaymentGranted(paymentId) {
    if (typeof paymentId !== 'string' || !paymentId.trim()) return;
    const clean = paymentId.trim();
    this.grantedPayments.add(clean);
    if (this.grantedPayments.size > MAX_GRANTED_PAYMENTS) {
      const trimmed = Array.from(this.grantedPayments).slice(-MAX_GRANTED_PAYMENTS);
      this.grantedPayments = new Set(trimmed);
    }
    this._saveGrantedPayments();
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

  grantRecoveredShopPayment(paymentId, grant) {
    if (!paymentId || !grant || !grant.type) return null;
    if (this.hasGrantedPayment(paymentId)) return null;

    if (grant.type === 'shop_pack') {
      const item = getShopItemById(grant.id);
      if (!item) return null;
      progressStore.addBooster(item.boosterKey, item.packSize);
      this.markPaymentGranted(paymentId);
      this._notify();
      return { itemId: item.id, boosterKey: item.boosterKey, quantity: item.packSize, paymentId };
    }

    if (grant.type === 'hearts') {
      const heartItem = getHeartItemById(grant.id);
      if (!heartItem) return null;
      if (heartItem.id === 'fullHearts') {
        progressStore.refillLivesFull();
      } else if (heartItem.id === 'unlimitedHearts1h') {
        progressStore.grantUnlimitedLives(grant.durationMs || heartItem.durationMs || UNLIMITED_HEARTS_DURATION_MS);
      } else {
        return null;
      }
      this.markPaymentGranted(paymentId);
      this._notify();
      return { itemId: heartItem.id, type: 'hearts', paymentId };
    }

    return null;
  }

  handleIncompletePayment(payment) {
    if (!payment || typeof payment !== 'object') return;
    const record = {
      identifier: typeof payment.identifier === 'string' ? payment.identifier.slice(0, 160) : '',
      amount: typeof payment.amount === 'number' ? payment.amount : null,
      memo: typeof payment.memo === 'string' ? payment.memo.slice(0, 200) : '',
      metadata: payment.metadata && typeof payment.metadata === 'object' ? { ...payment.metadata } : {},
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
          if (!data || !data.success) return;
          if (data.status === 'completed') {
            if (data.grant && (data.grant.type === 'shop_pack' || data.grant.type === 'hearts')) {
              this.grantRecoveredShopPayment(data.paymentId || record.identifier, data.grant);
            }
            this.clearIncompletePayment();
          } else if (data.status === 'cancelled' || data.status === 'not_found') {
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
      const message = t('piErrors.sdkPayUnavailable');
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
              const approveBody = {
                paymentId,
                itemId:
                  paymentData?.metadata?.itemId ||
                  (paymentData?.metadata?.type === 'extra_moves' ? 'extra_moves' : ''),
                amount: paymentData?.amount,
                metadata: paymentData?.metadata || {},
              };
              const res = await fetch(approveEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(approveBody),
              });
              const data = await readJsonSafe(res);
              if (!res.ok || data?.success === false) {
                const msg = formatPaymentError(data, 'piErrors.paymentFailed', res.status);
                console.warn('[PiPayment] approve failed', res.status, data?.code || data?.error || '');
                if (userCallbacks.onError) userCallbacks.onError(new Error(msg));
                finish({ ok: false, stage: 'approve', status: res.status, message: msg, error: msg, paymentId });
                return;
              }
              if (userCallbacks.onReadyForServerApproval) {
                userCallbacks.onReadyForServerApproval(paymentId, data);
              }
            } catch (err) {
              const msg = formatPaymentError(err, 'piErrors.approveNetwork');
              console.warn('[PiPayment] approve network error');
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
                const msg = formatPaymentError(data, 'piErrors.paymentFailed', res.status);
                console.warn('[PiPayment] complete failed', res.status, data?.code || data?.error || '');
                if (userCallbacks.onError) userCallbacks.onError(new Error(msg));
                finish({ ok: false, stage: 'complete', status: res.status, message: msg, error: msg, paymentId, txid });
                return;
              }
              if (userCallbacks.onReadyForServerCompletion) {
                userCallbacks.onReadyForServerCompletion(paymentId, txid, data);
              }
              finish({ ok: true, paymentId, txid, result: data });
            } catch (err) {
              const msg = formatPaymentError(err, 'piErrors.completeNetwork');
              console.warn('[PiPayment] complete network error');
              if (userCallbacks.onError) userCallbacks.onError(err);
              finish({ ok: false, stage: 'complete', message: msg, error: err, paymentId, txid });
            }
          },
          onCancel: (paymentId) => {
            if (userCallbacks.onCancel) userCallbacks.onCancel(paymentId);
            finish({ ok: false, cancelled: true, message: t('piErrors.paymentCancelled'), paymentId });
          },
          onError: (error, payment) => {
            const msg = formatPaymentError(error, 'piErrors.paymentFailed');
            console.warn('[PiPayment] sdk error', error?.response?.status || error?.status || '');
            if (payment && payment.identifier && (payment.status?.transaction_verified || payment.transaction?.txid)) {
              this.handleIncompletePayment(payment);
            }
            if (userCallbacks.onError) userCallbacks.onError(error, payment);
            finish({ ok: false, stage: 'sdk', message: msg, error, payment });
          },
        });
      } catch (err) {
        const msg = formatPaymentError(err, 'piErrors.paymentStartFailed');
        finish({ ok: false, stage: 'sdk', message: msg, error: err });
      }
    });
  }

  async authenticate() {
    if (this.loading) {
      return { ok: false, reason: 'busy', message: t('piErrors.signInBusy') };
    }

    this.lastError = '';
    const pi = this._getPiSdk();
    if (!pi || typeof pi.authenticate !== 'function') {
      this.lastError = t('piErrors.sdkAuthUnavailable');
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
        this.lastError = t('piErrors.readUsernameFailed');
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
        ? t('piErrors.signInFailed', { detail })
        : t('piErrors.signInCancelled');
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
