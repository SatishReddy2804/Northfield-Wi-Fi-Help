import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeApiBaseUrl, resolveApiUrl } from './apiConfig';
import {
  handleAskRequest,
  parseAllowedOrigins,
  resolveCorsOrigin,
} from '../server/askHandler';

test('normalizeApiBaseUrl and resolveApiUrl handle same-origin, Render URL, and trailing /api', () => {
  assert.equal(normalizeApiBaseUrl(undefined), '');
  assert.equal(normalizeApiBaseUrl(''), '');
  assert.equal(
    normalizeApiBaseUrl('https://northfield-wi-fi-help.onrender.com///'),
    'https://northfield-wi-fi-help.onrender.com',
  );
  assert.equal(normalizeApiBaseUrl('javascript:alert(1)'), '');
  assert.equal(normalizeApiBaseUrl('data:text/html,hi'), '');

  assert.equal(resolveApiUrl('/api/ask', ''), '/api/ask');
  assert.equal(
    resolveApiUrl('api/ask', 'https://northfield-wi-fi-help.onrender.com/'),
    'https://northfield-wi-fi-help.onrender.com/api/ask',
  );
  assert.equal(
    resolveApiUrl('/api/health', 'https://northfield-wi-fi-help.onrender.com/api'),
    'https://northfield-wi-fi-help.onrender.com/api/health',
  );
});

test('parseAllowedOrigins enforces strict Netlify + Render production allowlist and permits local dev only outside production', () => {
  const prodAllowed = parseAllowedOrigins(
    'https://northfield-wifi-help.netlify.app/, https://deploy-preview-42--northfield-wifi-help.netlify.app, invalid-url',
    'https://ais-preview.run.app',
    true,
  );
  assert.deepEqual(prodAllowed, [
    'https://northfield-wifi-help.netlify.app',
    'https://deploy-preview-42--northfield-wifi-help.netlify.app',
    'https://ais-preview.run.app',
  ]);
  assert.equal(
    resolveCorsOrigin('https://northfield-wifi-help.netlify.app', prodAllowed),
    'https://northfield-wifi-help.netlify.app',
  );
  assert.equal(
    resolveCorsOrigin('https://deploy-preview-42--northfield-wifi-help.netlify.app', prodAllowed),
    'https://deploy-preview-42--northfield-wifi-help.netlify.app',
  );
  assert.equal(resolveCorsOrigin('https://evil.netlify.app', prodAllowed), null);
  assert.equal(resolveCorsOrigin('http://localhost:5173', prodAllowed), null);
  assert.equal(resolveCorsOrigin(undefined, prodAllowed), null);

  const devAllowed = parseAllowedOrigins('', undefined, false);
  assert.equal(
    resolveCorsOrigin('http://localhost:5173', devAllowed),
    'http://localhost:5173',
  );
  assert.equal(
    resolveCorsOrigin('http://localhost:3000', devAllowed),
    'http://localhost:3000',
  );
});

test('handleAskRequest returns a clear 503 error when GEMINI_API_KEY is missing', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const result = await handleAskRequest('How many devices?', 'missing-key-test-ip');
    assert.equal(result.status, 503);
    assert.equal(typeof result.body.error, 'string');
    assert.match(String(result.body.error), /GEMINI_API_KEY/);
  } finally {
    if (previous !== undefined) {
      process.env.GEMINI_API_KEY = previous;
    }
  }
});
