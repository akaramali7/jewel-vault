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
    sendJson(res, 405, { error: 'Method Not Allowed', message: 'Use POST to approve payment.' }, req);
    return;
  }

  try {
    const body = await parseBody(req);
    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';

    if (!isValidPiIdentifier(paymentId)) {
      sendJson(res, 400, {
        success: false,
        error: 'Bad Request',
        message: 'Missing or invalid paymentId in request body.',
      }, req);
      return;
    }

    // Call Pi Platform API: POST /v2/payments/{paymentId}/approve
    const piResult = await callPiApi(`/payments/${encodeURIComponent(paymentId)}/approve`, 'POST');

    sendJson(res, 200, {
      success: true,
      paymentId,
      status: 'approved',
      result: piResult,
    }, req);
  } catch (err: any) {
    const status = err.status || 500;
    const isNotFound = status === 404;
    sendJson(res, status, {
      success: false,
      code: isNotFound ? 'payment_not_found' : 'approve_failed',
      error: isNotFound ? 'Payment Not Found' : 'Approval Failed',
      message: isNotFound
        ? 'Payment could not be found on Pi Network.'
        : 'Failed to approve payment with Pi Network.',
    }, req);
  }
}
