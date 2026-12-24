import test from 'node:test';
import assert from 'node:assert/strict';
import { SlidingWindowRateLimiter } from './rateLimiter';

test('sliding window allows requests up to limit and returns retryAfterSeconds when exceeded', () => {
  const limiter = new SlidingWindowRateLimiter(2, 10_000);
  const start = 1_000_000;

  const first = limiter.check('client-a', start);
  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);

  const second = limiter.check('client-a', start + 2_000);
  assert.equal(second.allowed, true);
  assert.equal(second.remaining, 0);

  const third = limiter.check('client-a', start + 3_000);
  assert.equal(third.allowed, false);
  assert.equal(third.retryAfterSeconds, 7);

  // Different client has its own quota.
  const other = limiter.check('client-b', start + 3_000);
  assert.equal(other.allowed, true);

  // Once the oldest hit expires outside the window, requests are allowed again.
  const afterWindow = limiter.check('client-a', start + 10_001);
  assert.equal(afterWindow.allowed, true);
});
