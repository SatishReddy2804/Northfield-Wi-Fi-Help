import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeApiBaseUrl, resolveApiUrl } from './apiConfig';
import {
  handleAskRequest,
  parseAllowedOrigins,
  resolveCorsOrigin,
} from '../server/askHandler';

test('normalizeApiBaseUrl and resolveApiUrl handle same-origin and Render origins safely', () => {
  assert.equal(normalizeApiBaseUrl(undefined), '');
  assert.equal(normalizeApiBaseUrl(''), '');
  assert.equal(
    normalizeApiBaseUrl('https://northfield-api.onrender.com///'),
    'https://northfield-api.onrender.com',
  );
  assert.equal(normalizeApiBaseUrl('javascript:alert(1)'), '');
  assert.equal(normalizeApiBaseUrl('data:text/html,hi'), '');

  assert.equal(resolveApiUrl('/api/ask', ''), '/api/ask');
  assert.equal(
    resolveApiUrl('api/ask', 'https://northfield-api.onrender.com/'),
    'https://northfield-api.onrender.com/api/ask',
  );
});

test('parseAllowedOrigins and resolveCorsOrigin enforce strict origin allowlist', () => {
  const allowed = parseAllowedOrigins(
    'https://northfield.vercel.app/, http://localhost:5173, invalid-url',
    'https://ais-preview.run.app',
  );
  assert.deepEqual(allowed, [
    'https://northfield.vercel.app',
    'http://localhost:5173',
    'https://ais-preview.run.app',
  ]);
  assert.equal(
    resolveCorsOrigin('https://northfield.vercel.app', allowed),
    'https://northfield.vercel.app',
  );
  assert.equal(resolveCorsOrigin('https://evil.example', allowed), null);
  assert.equal(resolveCorsOrigin(undefined, allowed), null);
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
