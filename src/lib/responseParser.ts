import { VALID_CLAUSE_IDS, type ClauseId } from './policy.ts';

export type AssistantStatus = 'answered' | 'not_covered' | 'clarification' | 'refused';

export interface StructuredAnswer {
  answer: string;
  status: AssistantStatus;
  citedClauses: ClauseId[];
  containsSecretWarning: boolean;
}

export const MAX_QUESTION_LENGTH = 1000;

const VALID_STATUSES: readonly AssistantStatus[] = [
  'answered',
  'not_covered',
  'clarification',
  'refused',
];

const VALID_CLAUSE_SET = new Set<string>(VALID_CLAUSE_IDS);

export type QuestionValidationResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

export function validateQuestionInput(raw: unknown): QuestionValidationResult {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Please enter a question as text.' };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'Please type a Wi-Fi question before asking.' };
  }
  if (trimmed.length > MAX_QUESTION_LENGTH) {
    return {
      ok: false,
      error: `Please keep your question under ${MAX_QUESTION_LENGTH} characters.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function extractClauseCitations(text: string): ClauseId[] {
  const found: ClauseId[] = [];
  const seen = new Set<string>();

  // Match standalone clause references like P1, P3, (P7), and ranges like P1–P7 / P1-P7.
  const rangeRegex = /\bP([1-7])\s*[–-]\s*P?([1-7])\b/gi;
  const singleRegex = /\b(P[1-7])\b/gi;

  let match: RegExpExecArray | null;
  while ((match = singleRegex.exec(text)) !== null) {
    const normalized = match[1].toUpperCase();
    if (VALID_CLAUSE_SET.has(normalized) && !seen.has(normalized)) {
      seen.add(normalized);
      found.push(normalized as ClauseId);
    }
  }

  while ((match = rangeRegex.exec(text)) !== null) {
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (Number.isInteger(start) && Number.isInteger(end) && start <= end) {
      for (let i = start; i <= end; i += 1) {
        const id = `P${i}`;
        if (VALID_CLAUSE_SET.has(id) && !seen.has(id)) {
          seen.add(id);
          found.push(id as ClauseId);
        }
      }
    }
  }

  return found.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

export function sanitizeClauseList(raw: unknown): ClauseId[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const seen = new Set<string>();
  const result: ClauseId[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') {
      continue;
    }
    const normalized = item.trim().toUpperCase();
    if (VALID_CLAUSE_SET.has(normalized) && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized as ClauseId);
    }
  }
  return result.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

export function mergeCitations(fromModel: unknown, fromText: string): ClauseId[] {
  const combined = new Set<ClauseId>([
    ...sanitizeClauseList(fromModel),
    ...extractClauseCitations(fromText),
  ]);
  return Array.from(combined).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

export function detectPossibleSecret(question: string): boolean {
  // Flags explicit credential-sharing patterns without returning or echoing the value.
  // Ignores common status phrases like "my password is not working" or "my password is forgotten".
  const explicitAssignment =
    /\b(?:password|passcode|pwd|pin|secret|api[_\s-]?key|token)\s*[:=]\s*\S+/i;
  if (explicitAssignment.test(question)) {
    return true;
  }

  const hereIsPattern =
    /\bhere(?:'s| is)\s+my\s+(?:password|passcode|login|pin|secret)\b/i;
  if (hereIsPattern.test(question)) {
    return true;
  }

  const isMatch = /\b(?:my\s+)?(?:password|passcode|pwd|pin)\s+is\s+([^\s.,;?!]+)/i.exec(
    question,
  );
  if (isMatch) {
    const nextWord = isMatch[1].toLowerCase();
    const benignWords = new Set([
      'not',
      'no',
      'forgotten',
      'lost',
      'wrong',
      'invalid',
      'locked',
      'expired',
      'missing',
      'broken',
      'blank',
      'failing',
      'rejected',
      'reset',
      'different',
      'the',
      'correct',
      'fine',
      'working',
      'correct.',
      'saved',
      'stored',
      'failing',
      'stopped',
    ]);
    return !benignWords.has(nextWord);
  }

  return false;
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) {
    return 0;
  }
  return cleaned.split(/\s+/).length;
}

export function inferStatusFromText(answer: string): AssistantStatus {
  const lower = answer.toLowerCase();
  if (
    lower.includes('does not cover') ||
    lower.includes("doesn't cover") ||
    lower.includes('doesn’t cover') ||
    lower.includes('not covered') ||
    lower.includes('policy says nothing about') ||
    lower.includes('policy does not answer') ||
    lower.includes('policy doesn’t answer') ||
    lower.includes("policy doesn't answer")
  ) {
    return 'not_covered';
  }
  if (
    lower.includes('cannot share') ||
    lower.includes("can't share") ||
    lower.includes('can’t share') ||
    lower.includes('cannot provide') ||
    lower.includes("can't provide") ||
    lower.includes('private') ||
    lower.includes('cannot add') ||
    lower.includes('no exception')
  ) {
    return 'refused';
  }
  if (answer.trim().endsWith('?') || lower.includes('is your friend')) {
    return 'clarification';
  }
  return 'answered';
}

export function parseModelResponse(rawOutput: string | undefined | null): StructuredAnswer {
  if (!rawOutput || typeof rawOutput !== 'string') {
    throw new Error('Model returned an empty response.');
  }
  const trimmed = rawOutput.trim();
  if (!trimmed) {
    throw new Error('Model returned an empty response.');
  }

  let parsed: Record<string, unknown> | null = null;
  try {
    const candidate = JSON.parse(trimmed);
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      parsed = candidate as Record<string, unknown>;
    }
  } catch {
    parsed = null;
  }

  if (parsed && typeof parsed.answer === 'string' && parsed.answer.trim().length > 0) {
    const answerText = parsed.answer.trim();
    const statusCandidate =
      typeof parsed.status === 'string' &&
      (VALID_STATUSES as readonly string[]).includes(parsed.status)
        ? (parsed.status as AssistantStatus)
        : inferStatusFromText(answerText);
    const citedClauses = mergeCitations(parsed.citedClauses, answerText);
    const containsSecretWarning = Boolean(parsed.containsSecretWarning);

    return {
      answer: answerText,
      status: statusCandidate,
      citedClauses,
      containsSecretWarning,
    };
  }

  // Fallback for plain text output if JSON parsing didn't match.
  const citedClauses = extractClauseCitations(trimmed);
  return {
    answer: trimmed,
    status: inferStatusFromText(trimmed),
    citedClauses,
    containsSecretWarning: false,
  };
}

export function parseRetryAfterSeconds(
  bodyValue: unknown,
  headerValue: string | null | undefined,
): number | null {
  if (typeof bodyValue === 'number' && Number.isFinite(bodyValue) && bodyValue > 0) {
    return Math.ceil(bodyValue);
  }
  if (typeof bodyValue === 'string' && bodyValue.trim() !== '') {
    const numeric = Number(bodyValue.trim());
    if (Number.isFinite(numeric) && numeric > 0) {
      return Math.ceil(numeric);
    }
  }
  if (typeof headerValue === 'string' && headerValue.trim() !== '') {
    const numeric = Number(headerValue.trim());
    if (Number.isFinite(numeric) && numeric > 0) {
      return Math.ceil(numeric);
    }
  }
  return null;
}

export function formatRateLimitMessage(retryAfterSeconds: number | null): string {
  if (retryAfterSeconds !== null && retryAfterSeconds > 0) {
    const unit = retryAfterSeconds === 1 ? 'second' : 'seconds';
    return `Too many questions. Try again in ${retryAfterSeconds} ${unit}.`;
  }
  return 'Too many questions. Try again later.';
}
