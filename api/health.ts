import type { IncomingMessage, ServerResponse } from 'http';
import { sendJson, setCorsHeaders } from './_utils.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }

  sendJson(res, 200, {
    status: 'ok',
    service: 'Jewel Vault API',
    runtime: 'Vercel Serverless',
    timestamp: new Date().toISOString(),
    endpoints: [
      { path: '/api/approve', method: 'POST', description: 'Approve Pi payment' },
      { path: '/api/complete', method: 'POST', description: 'Complete Pi payment with txid' },
      { path: '/api/incomplete', method: 'POST', description: 'Resolve incomplete Pi payment' },
      { path: '/api/payment', method: 'GET|POST', description: 'Unified Pi payment operations' },
      { path: '/api/health', method: 'GET', description: 'API health check' },
    ],
  });
}
