import type { IncomingMessage, ServerResponse } from 'http';
import {
  callPiApi,
  getApprovedPayment,
  getCompletedPayment,
  isValidPiIdentifier,
  parseBody,
  recordApprovedPayment,
  recordCompletedPayment,
  sendJson,
  setCorsHeaders,
  verifyCatalogPayment,
} from './_utils.js';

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
        message: 'Could not fetch payment details.',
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
        const bodyCheck = verifyCatalogPayment({
          itemId: body.itemId,
          amount: body.amount,
          metadata: body.metadata,
        });
        if (!bodyCheck.ok) {
          sendJson(res, 400, { success: false, code: bodyCheck.code, error: 'Invalid Payment Item', message: bodyCheck.message }, req);
          return;
        }
        const piPayment = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');
        if (piPayment && !piPayment.sandboxMock) {
          const authCheck = verifyCatalogPayment({
            itemId: piPayment?.metadata?.itemId,
            amount: piPayment?.amount,
            metadata: piPayment?.metadata,
          });
          if (!authCheck.ok || authCheck.item.id !== bodyCheck.item.id || authCheck.item.pricePi !== bodyCheck.item.pricePi) {
            sendJson(res, 400, { success: false, code: 'item_mismatch', error: 'Payment Verification Failed', message: 'Payment item or amount mismatch.' }, req);
            return;
          }
        }
        const result = await callPiApi(`/payments/${encodeURIComponent(paymentId)}/approve`, 'POST');
        recordApprovedPayment(paymentId, bodyCheck.item);
        sendJson(res, 200, { success: true, action: 'approve', grant: bodyCheck.item, result }, req);
        return;
      }

      if (action === 'complete') {
        const txid = typeof body.txid === 'string' ? body.txid.trim() : '';
        if (!isValidPiIdentifier(txid)) {
          sendJson(res, 400, { success: false, error: 'Bad Request', message: 'Missing or invalid txid for completion.' }, req);
          return;
        }
        const existing = getCompletedPayment(paymentId);
        if (existing) {
          sendJson(res, 200, { success: true, action: 'complete', alreadyCompleted: true, grant: existing.grant }, req);
          return;
        }
        const approved = getApprovedPayment(paymentId);
        const result = await callPiApi(`/payments/${encodeURIComponent(paymentId)}/complete`, 'POST', { txid });
        recordCompletedPayment(paymentId, txid, approved ? approved.grant : null);
        sendJson(res, 200, { success: true, action: 'complete', grant: approved ? approved.grant : null, result }, req);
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
        message: 'Failed to process payment action.',
      }, req);
      return;
    }
  }

  sendJson(res, 405, { error: 'Method Not Allowed' }, req);
}
