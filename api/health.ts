import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  parseAllowedOrigins,
  resolveCorsOrigin,
} from '../src/server/askHandler.ts';

function getHeader(req: IncomingMessage, name: string): string | undefined {
  const value = req.headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const allowedOrigins = parseAllowedOrigins(
    process.env.ALLOWED_ORIGINS,
    process.env.APP_URL,
  );
  const corsOrigin = resolveCorsOrigin(getHeader(req, 'origin'), allowedOrigins);
  if (corsOrigin) {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ok: true }));
}
