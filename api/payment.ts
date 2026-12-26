import type { IncomingMessage, ServerResponse } from 'http';
import { callPiApi, parseBody, sendJson, setCorsHeaders } from './_utils.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }

  // Support GET /api/payment?paymentId=...
  if (req.method === 'GET') {
    try {
      const url = new URL(req.url || '', 'http://localhost');
      const paymentId = url.searchParams.get('paymentId');
      if (!paymentId) {
        sendJson(res, 400, { error: 'Bad Request', message: 'Missing paymentId query parameter.' });
        return;
      }
      const payment = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');
      sendJson(res, 200, { success: true, payment });
      return;
    } catch (err: any) {
      sendJson(res, err.status || 500, {
        success: false,
        error: 'Fetch Failed',
        message: err.message || 'Could not fetch payment details.',
      });
      return;
    }
  }

  if (req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const action = body.action || 'status';
      const paymentId = body.paymentId || body.identifier;

      if (!paymentId) {
        sendJson(res, 400, { error: 'Bad Request', message: 'Missing paymentId in body.' });
        return;
      }

      if (action === 'approve') {
        const result = await callPiApi(`/payments/${encodeURIComponent(paymentId)}/approve`, 'POST');
        sendJson(res, 200, { success: true, action: 'approve', result });
        return;
      }

      if (action === 'complete') {
        const txid = body.txid;
        if (!txid) {
          sendJson(res, 400, { error: 'Bad Request', message: 'Missing txid for completion.' });
          return;
        }
        const result = await callPiApi(`/payments/${encodeURIComponent(paymentId)}/complete`, 'POST', { txid });
        sendJson(res, 200, { success: true, action: 'complete', result });
        return;
      }

      // Default: fetch payment status
      const payment = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');
      sendJson(res, 200, { success: true, payment });
      return;
    } catch (err: any) {
      sendJson(res, err.status || 500, {
        success: false,
        error: 'Payment Action Failed',
        message: err.message,
        details: err.details || null,
      });
      return;
    }
  }

  sendJson(res, 405, { error: 'Method Not Allowed' });
}
