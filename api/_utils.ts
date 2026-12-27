import type { IncomingMessage, ServerResponse } from 'http';
import { validatePaymentProduct } from '../src/game/config/shopConfig.js';

export interface VerifiedGrant {
  id: string;
  type: string;
  boosterKey?: string;
  pricePi: number;
  quantity: number;
  durationMs?: number;
}

export interface ApprovedPaymentRecord {
  paymentId: string;
  grant: VerifiedGrant;
  approvedAt: number;
}

export interface CompletedPaymentRecord {
  paymentId: string;
  txid: string;
  grant: VerifiedGrant | null;
  completedAt: number;
}

const MAX_PAYMENT_RECORDS = 500;
const approvedPayments = new Map<string, ApprovedPaymentRecord>();
const completedPayments = new Map<string, CompletedPaymentRecord>();

function pruneMap<T>(map: Map<string, T>) {
  while (map.size > MAX_PAYMENT_RECORDS) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export function recordApprovedPayment(paymentId: string, grant: VerifiedGrant) {
  approvedPayments.set(paymentId, {
    paymentId,
    grant,
    approvedAt: Date.now(),
  });
  pruneMap(approvedPayments);
}

export function getApprovedPayment(paymentId: string): ApprovedPaymentRecord | null {
  return approvedPayments.get(paymentId) || null;
}

export function recordCompletedPayment(paymentId: string, txid: string, grant: VerifiedGrant | null) {
  completedPayments.set(paymentId, {
    paymentId,
    txid,
    grant,
    completedAt: Date.now(),
  });
  pruneMap(completedPayments);
}

export function getCompletedPayment(paymentId: string): CompletedPaymentRecord | null {
  return completedPayments.get(paymentId) || null;
}

export type CatalogValidationResult =
  | { ok: true; item: VerifiedGrant }
  | { ok: false; code: string; message: string };

export function verifyCatalogPayment(input: { itemId?: unknown; amount?: unknown; metadata?: unknown }): CatalogValidationResult {
  const result = validatePaymentProduct(input as any);
  if (result.ok && result.item) {
    return { ok: true, item: result.item as VerifiedGrant };
  }
  return {
    ok: false,
    code: result.code || 'invalid_item',
    message: result.message || 'Invalid payment product.',
  };
}

export interface ExtendedRequest extends IncomingMessage {
  body?: any;
  query?: Record<string, string | string[]>;
}

export interface ExtendedResponse extends ServerResponse {
  status: (code: number) => ExtendedResponse;
  json: (data: any) => void;
  send: (body: any) => void;
}

export function isValidPiIdentifier(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 256 && /^[A-Za-z0-9._:-]+$/.test(trimmed);
}

export function setCorsHeaders(res: ServerResponse, req?: IncomingMessage) {
  const origin = req?.headers?.origin;
  const host = (req?.headers?.['x-forwarded-host'] || req?.headers?.host || '') as string;
  if (typeof origin === 'string' && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Vary', 'Origin');
      }
    } catch {
      // Ignore malformed Origin header.
    }
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );
}

export async function parseBody(req: IncomingMessage): Promise<any> {
  // If already parsed by Vercel / Express
  if ((req as any).body && typeof (req as any).body === 'object') {
    return (req as any).body;
  }
  if (typeof (req as any).body === 'string') {
    try {
      return JSON.parse((req as any).body);
    } catch {
      return {};
    }
  }

  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => {
      resolve({});
    });
  });
}

export function sendJson(res: ServerResponse, statusCode: number, payload: any, req?: IncomingMessage) {
  setCorsHeaders(res, req);
  if (typeof (res as any).status === 'function' && typeof (res as any).json === 'function') {
    (res as any).status(statusCode).json(payload);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export async function callPiApi(endpoint: string, method: string = 'GET', bodyData?: any) {
  const apiKey = process.env.PI_API_KEY;
  const baseUrl = (process.env.PI_API_URL || 'https://api.minepi.com/v2').replace(/\/+$/, '');
  const url = `${baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  if (!apiKey) {
    // In local sandbox / testing when PI_API_KEY is not configured yet
    return {
      sandboxMock: true,
      status: 'simulated_success',
      endpoint,
      method,
      data: bodyData || null,
      message: 'PI_API_KEY environment variable is not set. Simulated sandbox response.',
    };
  }

  const headers: Record<string, string> = {
    Authorization: `Key ${apiKey}`,
    'Content-Type': 'application/json',
  };

  const response = await fetch(url, {
    method,
    headers,
    body: bodyData ? JSON.stringify(bodyData) : undefined,
  });

  const text = await response.text();
  let parsed: any;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { raw: text };
  }

  if (!response.ok) {
    const error: any = new Error(`Pi API returned status ${response.status}`);
    error.status = response.status;
    error.details = parsed;
    throw error;
  }

  return parsed;
}
