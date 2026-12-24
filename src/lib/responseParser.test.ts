import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSystemPrompt,
  HELP_DESK_DETAILS,
  POLICY_CLAUSES,
} from './policy';
import {
  countWords,
  detectPossibleSecret,
  extractClauseCitations,
  formatRateLimitMessage,
  MAX_QUESTION_LENGTH,
  parseModelResponse,
  parseRetryAfterSeconds,
  validateQuestionInput,
} from './responseParser';

test('system prompt embeds all 7 clauses and rules 1 to 8', () => {
  const prompt = buildSystemPrompt();
  assert.match(prompt, /<policy>[\s\S]*<\/policy>/);
  for (const clause of POLICY_CLAUSES) {
    assert.ok(prompt.includes(clause.id), `Missing clause id ${clause.id}`);
    assert.ok(prompt.includes(clause.rule), `Missing clause rule ${clause.id}`);
  }
  for (let i = 1; i <= 8; i += 1) {
    assert.ok(prompt.includes(`${i}. `), `Missing rule ${i}`);
  }
  assert.ok(prompt.includes('under 90 words'));
});

test('help desk details match P7 and contain no phone or email', () => {
  assert.equal(HELP_DESK_DETAILS.location, 'Room 104, Admin Block');
  assert.equal(HELP_DESK_DETAILS.hours, 'Monday to Friday, 9:00–17:00');
  assert.equal(HELP_DESK_DETAILS.clauseId, 'P7');
  assert.ok(!/@/.test(HELP_DESK_DETAILS.note));
  assert.ok(!/\d{3}[-.\s]\d{3}/.test(HELP_DESK_DETAILS.location));
});

test('validateQuestionInput handles valid and invalid inputs', () => {
  assert.equal(validateQuestionInput('  How many devices?  ').ok, true);
  assert.equal(validateQuestionInput('').ok, false);
  assert.equal(validateQuestionInput('    ').ok, false);
  assert.equal(validateQuestionInput(123).ok, false);
  assert.equal(validateQuestionInput('a'.repeat(MAX_QUESTION_LENGTH + 1)).ok, false);
  assert.equal(validateQuestionInput('a'.repeat(MAX_QUESTION_LENGTH)).ok, true);
});

test('extractClauseCitations pulls valid P1-P7 clauses, deduplicates, and expands ranges', () => {
  assert.deepEqual(
    extractClauseCitations('See P3, P1, P3 again, and P99 or P0.'),
    ['P1', 'P3'],
  );
  assert.deepEqual(extractClauseCitations('Rules P1–P3 apply.'), ['P1', 'P2', 'P3']);
  assert.deepEqual(extractClauseCitations('Contact help desk (p7).'), ['P7']);
  assert.deepEqual(extractClauseCitations('No clause cited here.'), []);
});

test('parseModelResponse parses structured JSON and merges inline citations', () => {
  const raw = JSON.stringify({
    answer:
      'You can connect up to three devices at once (P3). Visit the IT Help Desk in Room 104, Admin Block (P7) for problems.',
    status: 'answered',
    citedClauses: ['P3', 'P99'],
    containsSecretWarning: false,
  });
  const parsed = parseModelResponse(raw);
  assert.equal(parsed.status, 'answered');
  assert.deepEqual(parsed.citedClauses, ['P3', 'P7']);
  assert.equal(parsed.containsSecretWarning, false);
  assert.ok(countWords(parsed.answer) < 90);
});

test('parseModelResponse falls back cleanly on plain text output', () => {
  const text =
    'The policy does not cover hostel Wi-Fi coverage. Please visit the IT Help Desk, Room 104, Admin Block, Monday to Friday, 9:00–17:00 (P7).';
  const parsed = parseModelResponse(text);
  assert.equal(parsed.status, 'not_covered');
  assert.deepEqual(parsed.citedClauses, ['P7']);
});

test('parseModelResponse throws on empty output', () => {
  assert.throws(() => parseModelResponse(''));
  assert.throws(() => parseModelResponse('   '));
  assert.throws(() => parseModelResponse(undefined));
});

test('detectPossibleSecret flags credential patterns without false positives on status phrasing', () => {
  assert.equal(detectPossibleSecret('My password is not working'), false);
  assert.equal(detectPossibleSecret('My password is forgotten'), false);
  assert.equal(detectPossibleSecret('password: fake-example-value'), true);
  assert.equal(detectPossibleSecret('my password is hunter2'), true);
  assert.equal(detectPossibleSecret('I forgot my password. How do I reset it?'), false);
  assert.equal(detectPossibleSecret('How many devices can I connect?'), false);
});

test('parseRetryAfterSeconds and formatRateLimitMessage match UI spec', () => {
  assert.equal(parseRetryAfterSeconds(12, null), 12);
  assert.equal(parseRetryAfterSeconds(undefined, '25'), 25);
  assert.equal(parseRetryAfterSeconds(0, ''), null);
  assert.equal(parseRetryAfterSeconds('abc', null), null);
  assert.equal(formatRateLimitMessage(12), 'Too many questions. Try again in 12 seconds.');
  assert.equal(formatRateLimitMessage(1), 'Too many questions. Try again in 1 second.');
  assert.equal(formatRateLimitMessage(null), 'Too many questions. Try again later.');
});
