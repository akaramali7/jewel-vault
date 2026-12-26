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
    sendJson(res, 405, { error: 'Method Not Allowed', message: 'Use POST to handle incomplete payment.' }, req);
    return;
  }

  try {
    const body = await parseBody(req);
    const payment = body.payment || body;
    const paymentId = typeof payment.identifier === 'string'
      ? payment.identifier.trim()
      : typeof payment.paymentId === 'string'
        ? payment.paymentId.trim()
        : '';

    if (!isValidPiIdentifier(paymentId)) {
      sendJson(res, 400, {
        success: false,
        error: 'Bad Request',
        message: 'Missing or invalid payment identifier in request body.',
      }, req);
      return;
    }

    // 1. Fetch payment current status from Pi Platform API: GET /v2/payments/{paymentId}
    const currentPayment = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');

    // 2. Check current status
    // If user has paid and txid exists on Pi side but status is not completed, complete it
    const txid = currentPayment?.transaction?.txid || payment?.transaction?.txid || payment?.txid;
    let finalResult = currentPayment;

    if (currentPayment?.status?.user_cancelled) {
      sendJson(res, 200, {
        success: true,
        paymentId,
        status: 'cancelled',
        message: 'Payment was cancelled by user.',
        payment: currentPayment,
      }, req);
      return;
    }

    if (!currentPayment?.status?.developer_approved) {
      // Approve if not yet approved
      await callPiApi(`/payments/${encodeURIComponent(paymentId)}/approve`, 'POST');
    }

    if (txid && !currentPayment?.status?.developer_completed) {
      // Complete with txid
      finalResult = await callPiApi(
        `/payments/${encodeURIComponent(paymentId)}/complete`,
        'POST',
        { txid }
      );
    }

    sendJson(res, 200, {
      success: true,
      paymentId,
      status: finalResult?.status?.developer_completed ? 'completed' : 'recovered',
      payment: finalResult,
    }, req);
  } catch (err: any) {
    const status = err.status || 500;
    sendJson(res, status, {
      success: false,
      error: 'Incomplete Payment Resolution Failed',
      message: err.message || 'Could not resolve incomplete payment with Pi Network.',
      details: err.details || null,
    }, req);
  }
}
