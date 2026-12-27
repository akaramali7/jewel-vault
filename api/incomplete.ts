import type { IncomingMessage, ServerResponse } from 'http';
import {
  callPiApi,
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
        code: 'invalid_payment_id',
        error: 'Bad Request',
        message: 'Missing or invalid payment identifier in request body.',
      }, req);
      return;
    }

    // 1. Fetch payment current status from Pi Platform API: GET /v2/payments/{paymentId}
    const currentPayment = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');

    if (currentPayment?.sandboxMock) {
      sendJson(res, 200, {
        success: true,
        paymentId,
        status: 'recovered',
        grant: null,
        payment: currentPayment,
      }, req);
      return;
    }

    // 2. Check current status & validate product against catalog
    const txid = currentPayment?.transaction?.txid || payment?.transaction?.txid || payment?.txid;
    const verified = verifyCatalogPayment({
      itemId: currentPayment?.metadata?.itemId,
      amount: currentPayment?.amount,
      metadata: currentPayment?.metadata,
    });
    const grant = verified.ok ? verified.item : null;
    let finalResult = currentPayment;

    if (currentPayment?.status?.user_cancelled || currentPayment?.status?.cancelled) {
      sendJson(res, 200, {
        success: true,
        paymentId,
        status: 'cancelled',
        message: 'Payment was cancelled.',
        grant: null,
        payment: currentPayment,
      }, req);
      return;
    }

    if (currentPayment?.status?.developer_completed || getCompletedPayment(paymentId)) {
      if (currentPayment?.status?.developer_completed && !getCompletedPayment(paymentId)) {
        recordCompletedPayment(paymentId, String(txid || ''), grant);
      }
      sendJson(res, 200, {
        success: true,
        paymentId,
        status: 'completed',
        alreadyCompleted: true,
        grant,
        payment: currentPayment,
      }, req);
      return;
    }

    if (!verified.ok) {
      sendJson(res, 400, {
        success: false,
        code: verified.code,
        error: 'Invalid Incomplete Payment',
        message: verified.message,
      }, req);
      return;
    }

    if (!currentPayment?.status?.developer_approved) {
      await callPiApi(`/payments/${encodeURIComponent(paymentId)}/approve`, 'POST');
    }
    recordApprovedPayment(paymentId, verified.item);

    if (txid && !currentPayment?.status?.developer_completed) {
      finalResult = await callPiApi(
        `/payments/${encodeURIComponent(paymentId)}/complete`,
        'POST',
        { txid }
      );
      recordCompletedPayment(paymentId, String(txid), verified.item);
    }

    const isDone = Boolean(finalResult?.status?.developer_completed || (txid && finalResult));
    sendJson(res, 200, {
      success: true,
      paymentId,
      status: isDone ? 'completed' : 'recovered',
      alreadyCompleted: false,
      grant: isDone ? verified.item : null,
      payment: finalResult,
    }, req);
  } catch (err: any) {
    const status = err.status || 500;
    if (status === 404) {
      sendJson(res, 200, {
        success: true,
        status: 'not_found',
        grant: null,
        message: 'Payment record no longer exists on Pi Network.',
      }, req);
      return;
    }
    sendJson(res, status, {
      success: false,
      code: 'incomplete_failed',
      error: 'Incomplete Payment Resolution Failed',
      message: 'Could not resolve incomplete payment with Pi Network.',
    }, req);
  }
}
