import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  EXAMPLE_PROMPTS,
  type ClauseId,
} from './lib/policy';
import {
  MAX_QUESTION_LENGTH,
  parseRetryAfterSeconds,
  validateQuestionInput,
  type StructuredAnswer,
} from './lib/responseParser';
import { apiUrl } from './lib/apiConfig';
import { AnswerPanel, type AnswerState } from './components/AnswerPanel';
import { PolicySheet } from './components/PolicySheet';
import { HelpDeskSheet } from './components/HelpDeskSheet';
import { ReferenceSidebar } from './components/ReferenceSidebar';

export default function App() {
  const [question, setQuestion] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [answerState, setAnswerState] = useState<AnswerState>({ kind: 'idle' });
  const [rateLimitSeconds, setRateLimitSeconds] = useState<number | null>(null);

  const [policySheetOpen, setPolicySheetOpen] = useState(false);
  const [highlightedClause, setHighlightedClause] = useState<ClauseId | null>(null);
  const [helpDeskOpen, setHelpDeskOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const lastSubmittedQuestionRef = useRef<string>('');
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const currentCitedClauses: readonly ClauseId[] =
    answerState.kind === 'result' ? answerState.data.citedClauses : [];

  // Count down rate-limit timer once per second when server provides a numeric wait.
  useEffect(() => {
    if (rateLimitSeconds === null) {
      return;
    }
    if (rateLimitSeconds <= 0) {
      setRateLimitSeconds(null);
      setAnswerState((prev) => (prev.kind === 'rate_limit' ? { kind: 'idle' } : prev));
      return;
    }
    const timer = window.setTimeout(() => {
      const next = rateLimitSeconds - 1;
      if (next <= 0) {
        setRateLimitSeconds(null);
        setAnswerState((prev) => (prev.kind === 'rate_limit' ? { kind: 'idle' } : prev));
      } else {
        setRateLimitSeconds(next);
        setAnswerState({ kind: 'rate_limit', retryAfterSeconds: next });
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [rateLimitSeconds]);

  // Cancel any in-flight request on unmount.
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const isLoading = answerState.kind === 'loading';
  const isRateLimited = rateLimitSeconds !== null && rateLimitSeconds > 0;
  const isAskDisabled = isLoading || isRateLimited;

  const submitQuestion = useCallback(
    async (rawQuestion: string) => {
      if (rateLimitSeconds !== null && rateLimitSeconds > 0) {
        return;
      }

      const validation = validateQuestionInput(rawQuestion);
      if (!validation.ok) {
        setInputError(validation.error);
        textareaRef.current?.focus();
        return;
      }

      setInputError(null);
      lastSubmittedQuestionRef.current = validation.value;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setAnswerState({ kind: 'loading' });

      try {
        const response = await fetch(apiUrl('/api/ask'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: validation.value }),
          signal: controller.signal,
        });

        let payload: Record<string, unknown> | null = null;
        try {
          payload = (await response.json()) as Record<string, unknown>;
        } catch {
          payload = null;
        }

        if (response.status === 429) {
          const seconds = parseRetryAfterSeconds(
            payload?.retryAfterSeconds,
            response.headers.get('Retry-After'),
          );
          if (seconds !== null) {
            setRateLimitSeconds(seconds);
          } else {
            setRateLimitSeconds(null);
          }
          setAnswerState({
            kind: 'rate_limit',
            retryAfterSeconds: seconds,
          });
          return;
        }

        if (!response.ok || !payload || typeof payload.answer !== 'string') {
          setAnswerState({
            kind: 'error',
            message: 'Error: we couldn’t get an answer. Your question is still here.',
          });
          return;
        }

        const data: StructuredAnswer = {
          answer: payload.answer,
          status:
            payload.status === 'answered' ||
            payload.status === 'not_covered' ||
            payload.status === 'clarification' ||
            payload.status === 'refused'
              ? payload.status
              : 'answered',
          citedClauses: Array.isArray(payload.citedClauses)
            ? (payload.citedClauses as ClauseId[])
            : [],
          containsSecretWarning: Boolean(payload.containsSecretWarning),
        };

        setAnswerState({
          kind: 'result',
          data,
          question: validation.value,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setAnswerState({
          kind: 'error',
          message: 'Error: we couldn’t get an answer. Your question is still here.',
        });
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [rateLimitSeconds],
  );

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitQuestion(question);
  };

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!isAskDisabled) {
        void submitQuestion(question);
      }
    }
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setAnswerState({ kind: 'idle' });
    textareaRef.current?.focus();
  };

  const handleRetry = () => {
    const candidate = question.trim() || lastSubmittedQuestionRef.current;
    void submitQuestion(candidate);
  };

  const handleRunExampleOrScenario = (promptText: string) => {
    setQuestion(promptText);
    setInputError(null);
    void submitQuestion(promptText);
  };

  const restoreFocusAfterClose = useCallback(() => {
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    if (target && document.contains(target)) {
      requestAnimationFrame(() => target.focus());
    }
  }, []);

  const openPolicySheet = useCallback(
    (clauseId: ClauseId | null, trigger: HTMLElement | null) => {
      returnFocusRef.current = trigger;
      setHighlightedClause(clauseId);
      setPolicySheetOpen(true);
    },
    [],
  );

  const closePolicySheet = useCallback(() => {
    setPolicySheetOpen(false);
    setHighlightedClause(null);
    restoreFocusAfterClose();
  }, [restoreFocusAfterClose]);

  const openHelpDeskSheet = useCallback((trigger: HTMLElement | null) => {
    returnFocusRef.current = trigger;
    setHelpDeskOpen(true);
  }, []);

  const closeHelpDeskSheet = useCallback(() => {
    setHelpDeskOpen(false);
    restoreFocusAfterClose();
  }, [restoreFocusAfterClose]);

  const handleViewClauseP7FromHelpDesk = useCallback(() => {
    setHelpDeskOpen(false);
    setHighlightedClause('P7');
    setPolicySheetOpen(true);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-hairline bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <a
            href="#main-content"
            className="font-serif text-lg font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 sm:text-xl"
          >
            Northfield Wi-Fi Help
          </a>

          <div className="flex items-center gap-2 shrink-0 sm:gap-3">
            <button
              type="button"
              onClick={(event) => openPolicySheet(null, event.currentTarget)}
              className="hidden min-h-[44px] items-center justify-center rounded-lg px-3 text-base font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink whitespace-nowrap shrink-0 sm:inline-flex"
            >
              Policy
            </button>
            <button
              type="button"
              onClick={(event) => openHelpDeskSheet(event.currentTarget)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-navy bg-surface px-4 text-base font-medium text-navy transition-colors hover:bg-navy-tint whitespace-nowrap shrink-0"
            >
              Ask a human
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6 sm:py-8 lg:px-10"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Primary Q&A column */}
          <div className="space-y-4 sm:space-y-6 lg:col-span-7">
            <div>
              <p className="text-sm text-ink-muted">
                Fictional demo · Clauses P1–P7
              </p>
              <h1 className="mt-1.5 font-serif text-2xl font-semibold tracking-tight text-ink text-balance sm:text-4xl">
                Wi-Fi policy answers, with sources
              </h1>
            </div>

            <form
              onSubmit={handleFormSubmit}
              noValidate
              className="space-y-4 rounded-2xl border border-hairline bg-surface p-4 sm:p-6"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="question-input"
                    className="text-base font-semibold text-ink"
                  >
                    Your question
                  </label>
                  <span className="text-sm text-ink-muted tabular-nums">
                    {question.length}/{MAX_QUESTION_LENGTH}
                  </span>
                </div>
                <textarea
                  ref={textareaRef}
                  id="question-input"
                  name="question"
                  rows={3}
                  value={question}
                  maxLength={MAX_QUESTION_LENGTH}
                  onChange={(event) => {
                    setQuestion(event.target.value);
                    if (inputError) {
                      setInputError(null);
                    }
                  }}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder="Do not type passwords"
                  aria-describedby={
                    inputError ? 'question-hint question-error' : 'question-hint'
                  }
                  aria-invalid={inputError ? 'true' : 'false'}
                  className="mt-2 block w-full resize-y rounded-xl border border-hairline bg-paper px-4 py-3 text-base leading-relaxed text-ink placeholder:text-ink-muted/80 transition-colors focus:border-navy focus:bg-surface"
                />
                <p id="question-hint" className="mt-1.5 text-sm text-ink-muted">
                  Enter sends · Shift+Enter adds a line
                </p>
                {inputError && (
                  <p
                    id="question-error"
                    role="alert"
                    className="mt-2 text-base font-medium text-danger"
                  >
                    {inputError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isAskDisabled}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-navy px-6 text-base font-semibold text-white transition-colors hover:bg-navy-hover disabled:cursor-not-allowed disabled:bg-ink-muted/60 whitespace-nowrap"
              >
                {isLoading
                  ? 'Checking the policy…'
                  : isRateLimited
                    ? `Wait ${rateLimitSeconds}s`
                    : 'Ask'}
              </button>
            </form>

            <div>
              <h2 className="text-sm font-semibold text-ink-muted">
                Try an example
              </h2>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {EXAMPLE_PROMPTS.map((example) => (
                  <button
                    key={example.id}
                    type="button"
                    disabled={isAskDisabled}
                    onClick={() => handleRunExampleOrScenario(example.question)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-hairline bg-surface px-4 text-base font-medium text-ink transition-colors hover:border-navy hover:bg-navy-tint hover:text-navy disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    {example.label}
                  </button>
                ))}
              </div>
            </div>

            <AnswerPanel
              state={answerState}
              onCancel={handleCancel}
              onRetry={handleRetry}
              onOpenClause={(clauseId, trigger) =>
                openPolicySheet(clauseId, trigger)
              }
              onOpenPolicy={(trigger) => openPolicySheet(null, trigger)}
              onOpenHelpDesk={(trigger) => openHelpDeskSheet(trigger)}
            />

            {/* Mobile-only access to the full policy and stress tests */}
            <div className="border-t border-hairline pt-6 lg:hidden">
              <ReferenceSidebar
                idPrefix="mobile"
                citedClauses={currentCitedClauses}
                highlightedClause={highlightedClause}
                onInspectClause={(clauseId, trigger) =>
                  openPolicySheet(clauseId, trigger)
                }
                onRunScenario={handleRunExampleOrScenario}
                disabled={isAskDisabled}
              />
            </div>
          </div>

          {/* Desktop reference column */}
          <div className="hidden lg:col-span-5 lg:block">
            <ReferenceSidebar
              idPrefix="desktop"
              citedClauses={currentCitedClauses}
              highlightedClause={highlightedClause}
              onInspectClause={(clauseId, trigger) =>
                openPolicySheet(clauseId, trigger)
              }
              onRunScenario={handleRunExampleOrScenario}
              disabled={isAskDisabled}
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-hairline bg-paper">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
          <p>Northfield College IT · Fictional policy demo · Clauses P1–P7</p>
          <button
            type="button"
            onClick={(event) => openPolicySheet(null, event.currentTarget)}
            className="inline-flex min-h-[44px] items-center self-start font-medium text-navy underline decoration-navy/40 underline-offset-4 hover:decoration-navy sm:self-auto"
          >
            View full policy
          </button>
        </div>
      </footer>

      <PolicySheet
        open={policySheetOpen}
        highlightedClause={highlightedClause}
        citedClauses={currentCitedClauses}
        onClose={closePolicySheet}
      />

      <HelpDeskSheet
        open={helpDeskOpen}
        onClose={closeHelpDeskSheet}
        onViewClauseP7={handleViewClauseP7FromHelpDesk}
      />
    </div>
  );
}
