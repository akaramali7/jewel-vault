import type { IncomingMessage, ServerResponse } from 'http';
import { callPiApi, isValidPiIdentifier, parseBody, sendJson, setCorsHeaders } from './_utils.js';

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

  try {
    const body = await parseBody(req);
    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    const txid = typeof body.txid === 'string' ? body.txid.trim() : '';

    if (!isValidPiIdentifier(paymentId) || !isValidPiIdentifier(txid)) {
      sendJson(res, 400, {
        success: false,
        error: 'Bad Request',
        message: 'Missing or invalid paymentId or txid in request body.',
      }, req);
      return;
    }

    // Call Pi Platform API: POST /v2/payments/{paymentId}/complete
    const piResult = await callPiApi(
      `/payments/${encodeURIComponent(paymentId)}/complete`,
      'POST',
      { txid }
    );

    sendJson(res, 200, {
      success: true,
      paymentId,
      txid,
      status: 'completed',
      result: piResult,
    }, req);
  } catch (err: any) {
    const status = err.status || 500;
    if (status === 400 || status === 409) {
      try {
        const body = await parseBody(req);
        const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
        const txid = typeof body.txid === 'string' ? body.txid.trim() : '';
        if (isValidPiIdentifier(paymentId)) {
          const check = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');
          if (check?.status?.developer_completed) {
            sendJson(res, 200, {
              success: true,
              paymentId,
              txid: txid || check?.transaction?.txid || '',
              status: 'completed',
              alreadyCompleted: true,
              result: check,
            }, req);
            return;
          }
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
