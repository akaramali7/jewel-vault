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
    sendJson(res, status, {
      success: false,
      error: 'Completion Failed',
      message: err.message || 'Failed to complete payment with Pi Network.',
      details: err.details || null,
    }, req);
  }
}
