import type { IncomingMessage, ServerResponse } from 'http';
import { callPiApi, isValidPiIdentifier, parseBody, sendJson, setCorsHeaders } from './_utils.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(res, req);

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }

  // Support GET /api/payment?paymentId=...
  if (req.method === 'GET') {
    try {
      const url = new URL(req.url || '', 'http://localhost');
      const paymentId = (url.searchParams.get('paymentId') || '').trim();
      if (!isValidPiIdentifier(paymentId)) {
        sendJson(res, 400, { success: false, error: 'Bad Request', message: 'Missing or invalid paymentId query parameter.' }, req);
        return;
      }
      const payment = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');
      sendJson(res, 200, { success: true, payment }, req);
      return;
    } catch (err: any) {
      sendJson(res, err.status || 500, {
        success: false,
        error: 'Fetch Failed',
        message: err.message || 'Could not fetch payment details.',
      }, req);
      return;
    }
  }

  if (req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const action = body.action || 'status';
      const rawId = body.paymentId || body.identifier;
      const paymentId = typeof rawId === 'string' ? rawId.trim() : '';

      if (!isValidPiIdentifier(paymentId)) {
        sendJson(res, 400, { success: false, error: 'Bad Request', message: 'Missing or invalid paymentId in body.' }, req);
        return;
      }

      if (action === 'approve') {
        const result = await callPiApi(`/payments/${encodeURIComponent(paymentId)}/approve`, 'POST');
        sendJson(res, 200, { success: true, action: 'approve', result }, req);
        return;
      }

      if (action === 'complete') {
        const txid = typeof body.txid === 'string' ? body.txid.trim() : '';
        if (!isValidPiIdentifier(txid)) {
          sendJson(res, 400, { success: false, error: 'Bad Request', message: 'Missing or invalid txid for completion.' }, req);
          return;
        }
        const result = await callPiApi(`/payments/${encodeURIComponent(paymentId)}/complete`, 'POST', { txid });
        sendJson(res, 200, { success: true, action: 'complete', result }, req);
        return;
      }

      // Default: fetch payment status
      const payment = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');
      sendJson(res, 200, { success: true, payment }, req);
      return;
    } catch (err: any) {
      sendJson(res, err.status || 500, {
        success: false,
        error: 'Payment Action Failed',
        message: err.message,
        details: err.details || null,
      }, req);
      return;
    }
  }

  sendJson(res, 405, { error: 'Method Not Allowed' }, req);
}
