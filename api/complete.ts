import type { IncomingMessage, ServerResponse } from 'http';
import {
  callPiApi,
  getApprovedPayment,
  getCompletedPayment,
  isValidPiIdentifier,
  parseBody,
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

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed', message: 'Use POST to complete payment.' }, req);
    return;
  }

  let paymentId = '';
  let txid = '';

  try {
    const body = await parseBody(req);
    paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    txid = typeof body.txid === 'string' ? body.txid.trim() : '';

    if (!isValidPiIdentifier(paymentId) || !isValidPiIdentifier(txid)) {
      sendJson(res, 400, {
        success: false,
        code: 'invalid_request',
        error: 'Bad Request',
        message: 'Missing or invalid paymentId or txid in request body.',
      }, req);
      return;
    }

    // Idempotency: return alreadyCompleted immediately if this payment was already completed.
    const existing = getCompletedPayment(paymentId);
    if (existing) {
      sendJson(res, 200, {
        success: true,
        paymentId,
        txid: existing.txid || txid,
        status: 'completed',
        alreadyCompleted: true,
        grant: existing.grant,
      }, req);
      return;
    }

    const approved = getApprovedPayment(paymentId);
    let grant = approved ? approved.grant : null;

    // Call Pi Platform API: POST /v2/payments/{paymentId}/complete
    const piResult = await callPiApi(
      `/payments/${encodeURIComponent(paymentId)}/complete`,
      'POST',
      { txid }
    );

    if (!grant && piResult && !piResult.sandboxMock) {
      const check = verifyCatalogPayment({
        itemId: piResult?.metadata?.itemId,
        amount: piResult?.amount,
        metadata: piResult?.metadata,
      });
      if (check.ok) {
        grant = check.item;
      }
    }

    recordCompletedPayment(paymentId, txid, grant);

    sendJson(res, 200, {
      success: true,
      paymentId,
      txid,
      status: 'completed',
      alreadyCompleted: false,
      grant,
      result: piResult,
    }, req);
  } catch (err: any) {
    const status = err.status || 500;
    if ((status === 400 || status === 409) && isValidPiIdentifier(paymentId)) {
      try {
        const check = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');
        if (check?.status?.developer_completed) {
          const verified = verifyCatalogPayment({
            itemId: check?.metadata?.itemId,
            amount: check?.amount,
            metadata: check?.metadata,
          });
          const approved = getApprovedPayment(paymentId);
          const grant = verified.ok ? verified.item : approved ? approved.grant : null;
          const resolvedTxid = txid || check?.transaction?.txid || '';
          recordCompletedPayment(paymentId, resolvedTxid, grant);

          sendJson(res, 200, {
            success: true,
            paymentId,
            txid: resolvedTxid,
            status: 'completed',
            alreadyCompleted: true,
            grant,
            result: check,
          }, req);
          return;
        }
      } catch {
        // Fall through to structured error response below.
      }
    }
    const isNotFound = status === 404;
    sendJson(res, status, {
      success: false,
      code: isNotFound ? 'payment_not_found' : 'complete_failed',
      error: isNotFound ? 'Payment Not Found' : 'Completion Failed',
      message: isNotFound
        ? 'Payment could not be found on Pi Network.'
        : 'Failed to complete payment with Pi Network.',
    }, req);
  }
}
