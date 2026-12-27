import type { IncomingMessage, ServerResponse } from 'http';
import {
  callPiApi,
  getCompletedPayment,
  isValidPiIdentifier,
  parseBody,
  recordApprovedPayment,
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
    sendJson(res, 405, { error: 'Method Not Allowed', message: 'Use POST to approve payment.' }, req);
    return;
  }

  try {
    const body = await parseBody(req);
    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';

    if (!isValidPiIdentifier(paymentId)) {
      sendJson(res, 400, {
        success: false,
        code: 'invalid_payment_id',
        error: 'Bad Request',
        message: 'Missing or invalid paymentId in request body.',
      }, req);
      return;
    }

    // Idempotency: if already completed, never approve again.
    const existingDone = getCompletedPayment(paymentId);
    if (existingDone) {
      sendJson(res, 200, {
        success: true,
        paymentId,
        status: 'completed',
        alreadyCompleted: true,
        grant: existingDone.grant,
      }, req);
      return;
    }

    // 1. Validate requested item and amount against the shared catalog before calling Pi API.
    const bodyCheck = verifyCatalogPayment({
      itemId: body.itemId,
      amount: body.amount,
      metadata: body.metadata,
    });
    if (!bodyCheck.ok) {
      sendJson(res, 400, {
        success: false,
        code: bodyCheck.code,
        error: 'Invalid Payment Item',
        message: bodyCheck.message,
      }, req);
      return;
    }

    let verifiedGrant = bodyCheck.item;

    // 2. When PI_API_KEY is configured, verify the authoritative payment record on Pi Platform API.
    const piPayment = await callPiApi(`/payments/${encodeURIComponent(paymentId)}`, 'GET');
    if (piPayment && !piPayment.sandboxMock) {
      if (piPayment?.status?.user_cancelled || piPayment?.status?.cancelled) {
        sendJson(res, 400, {
          success: false,
          code: 'payment_cancelled',
          error: 'Payment Cancelled',
          message: 'Payment was cancelled.',
        }, req);
        return;
      }

      if (piPayment?.status?.developer_completed) {
        const doneCheck = verifyCatalogPayment({
          itemId: piPayment?.metadata?.itemId,
          amount: piPayment?.amount,
          metadata: piPayment?.metadata,
        });
        sendJson(res, 200, {
          success: true,
          paymentId,
          status: 'completed',
          alreadyCompleted: true,
          grant: doneCheck.ok ? doneCheck.item : null,
          result: piPayment,
        }, req);
        return;
      }

      const authCheck = verifyCatalogPayment({
        itemId: piPayment?.metadata?.itemId,
        amount: piPayment?.amount,
        metadata: piPayment?.metadata,
      });
      if (!authCheck.ok) {
        sendJson(res, 400, {
          success: false,
          code: authCheck.code,
          error: 'Payment Verification Failed',
          message: authCheck.message,
        }, req);
        return;
      }

      // Ensure client didn't claim a different item than Pi's authoritative payment record.
      if (authCheck.item.id !== bodyCheck.item.id || authCheck.item.pricePi !== bodyCheck.item.pricePi) {
        sendJson(res, 400, {
          success: false,
          code: 'item_mismatch',
          error: 'Payment Verification Failed',
          message: 'Payment item does not match the approved product.',
        }, req);
        return;
      }

      verifiedGrant = authCheck.item;

      if (piPayment?.status?.developer_approved) {
        recordApprovedPayment(paymentId, verifiedGrant);
        sendJson(res, 200, {
          success: true,
          paymentId,
          status: 'approved',
          alreadyApproved: true,
          grant: verifiedGrant,
          result: piPayment,
        }, req);
        return;
      }
    }

    // 3. Call Pi Platform API: POST /v2/payments/{paymentId}/approve
    const piResult = await callPiApi(`/payments/${encodeURIComponent(paymentId)}/approve`, 'POST');
    recordApprovedPayment(paymentId, verifiedGrant);

    sendJson(res, 200, {
      success: true,
      paymentId,
      status: 'approved',
      grant: verifiedGrant,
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
