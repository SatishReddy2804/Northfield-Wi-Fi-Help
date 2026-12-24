import {
  AlertTriangle,
  Hourglass,
  Info,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { HELP_DESK_DETAILS, type ClauseId } from '../lib/policy';
import {
  formatRateLimitMessage,
  type StructuredAnswer,
} from '../lib/responseParser';
import { CitationChip } from './CitationChip';

export type AnswerState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'result'; data: StructuredAnswer; question: string }
  | { kind: 'error'; message: string }
  | { kind: 'rate_limit'; retryAfterSeconds: number | null };

interface AnswerPanelProps {
  state: AnswerState;
  onCancel: () => void;
  onRetry: () => void;
  onOpenClause: (clauseId: ClauseId, trigger: HTMLButtonElement | null) => void;
  onOpenPolicy: (trigger: HTMLButtonElement | null) => void;
  onOpenHelpDesk: (trigger: HTMLButtonElement | null) => void;
}

export function AnswerPanel({
  state,
  onCancel,
  onRetry,
  onOpenClause,
  onOpenPolicy,
  onOpenHelpDesk,
}: AnswerPanelProps) {
  if (state.kind === 'idle') {
    return (
      <section
        aria-labelledby="answer-heading"
        className="border-t border-hairline pt-6"
      >
        <h2
          id="answer-heading"
          className="font-serif text-xl font-semibold text-ink"
        >
          Answer
        </h2>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-ink-muted">
          Ask a question above or choose an example. Every policy fact cites its
          clause (P1–P7). If the policy does not cover your question, you will
          see the IT Help Desk details instead.
        </p>
      </section>
    );
  }

  if (state.kind === 'loading') {
    return (
      <section
        aria-labelledby="answer-heading"
        aria-live="polite"
        role="status"
        className="rounded-xl border border-hairline bg-surface p-5 sm:p-6"
      >
        <h2 id="answer-heading" className="sr-only">
          Answer status
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-base font-medium text-ink">
            <Loader2
              className="h-5 w-5 shrink-0 animate-spin text-navy"
              aria-hidden="true"
            />
            <span>Checking the policy…</span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-hairline bg-surface px-4 text-base font-medium text-ink transition-colors hover:bg-surface-muted whitespace-nowrap"
          >
            Cancel
          </button>
        </div>
      </section>
    );
  }

  if (state.kind === 'error') {
    return (
      <section
        aria-labelledby="answer-heading"
        role="alert"
        aria-live="assertive"
        className="rounded-xl border border-danger-border bg-danger-bg p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <h2
              id="answer-heading"
              className="text-base font-semibold text-danger"
            >
              Error: we couldn’t get an answer. Your question is still here.
            </h2>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-danger px-4 text-base font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={(event) => onOpenHelpDesk(event.currentTarget)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-danger-border bg-surface px-4 text-base font-medium text-ink transition-colors hover:bg-surface-muted whitespace-nowrap"
              >
                Ask a human
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (state.kind === 'rate_limit') {
    const message = formatRateLimitMessage(state.retryAfterSeconds);
    return (
      <section
        aria-labelledby="answer-heading"
        role="alert"
        aria-live="polite"
        className="rounded-xl border border-caution-border bg-caution-bg p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <Hourglass
            className="mt-0.5 h-5 w-5 shrink-0 text-caution"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <h2
              id="answer-heading"
              className="text-base font-semibold text-caution tabular-nums"
            >
              {message}
            </h2>
            <p className="mt-1.5 text-base leading-relaxed text-ink">
              The Ask button will turn back on automatically when the wait ends.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={(event) => onOpenHelpDesk(event.currentTarget)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-caution-border bg-surface px-4 text-base font-medium text-ink transition-colors hover:bg-surface-muted whitespace-nowrap"
              >
                Ask a human
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const { data } = state;
  const isNotCovered = data.status === 'not_covered';

  return (
    <section
      aria-labelledby="answer-heading"
      aria-live="polite"
      role="status"
      data-answer-status={data.status}
      className={`rounded-xl border p-5 sm:p-6 ${
        isNotCovered
          ? 'border-info-border bg-info-bg'
          : 'border-hairline bg-surface'
      }`}
    >
      {isNotCovered ? (
        <div className="flex items-start gap-3">
          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-info"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <h2
              id="answer-heading"
              className="font-serif text-xl font-semibold text-info"
            >
              Not covered by the policy
            </h2>
            <p className="mt-2 max-w-prose text-base leading-relaxed text-ink">
              {data.answer}
            </p>
            <p className="mt-3 text-base text-ink">
              <span className="font-semibold">{HELP_DESK_DETAILS.name}:</span>{' '}
              {HELP_DESK_DETAILS.location}, {HELP_DESK_DETAILS.hours}.
            </p>
          </div>
        </div>
      ) : (
        <div>
          <h2
            id="answer-heading"
            className="font-serif text-xl font-semibold text-ink"
          >
            Answer
          </h2>
          <p className="mt-2.5 max-w-prose text-base leading-relaxed text-ink">
            {data.answer}
          </p>
        </div>
      )}

      {data.containsSecretWarning && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-caution-border bg-caution-bg p-3.5 text-base text-ink">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-caution"
            aria-hidden="true"
          />
          <p>
            Please do not share passwords or other sign-in secrets here (Clause
            P6). If you forgot your password, reset it in person at the IT Help
            Desk with your college ID card.
          </p>
        </div>
      )}

      {data.citedClauses.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {data.citedClauses.map((clauseId) => (
            <CitationChip
              key={clauseId}
              clauseId={clauseId}
              onSelect={onOpenClause}
            />
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-hairline pt-4">
        {isNotCovered ? (
          <>
            <button
              type="button"
              onClick={(event) => onOpenPolicy(event.currentTarget)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-hairline bg-surface px-4 text-base font-medium text-navy transition-colors hover:bg-navy-tint whitespace-nowrap"
            >
              View policy
            </button>
            <button
              type="button"
              onClick={(event) => onOpenHelpDesk(event.currentTarget)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-navy px-4 text-base font-medium text-white transition-colors hover:bg-navy-hover whitespace-nowrap"
            >
              Ask a human
            </button>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-base text-ink-muted">
            <span>Still stuck?</span>
            <button
              type="button"
              onClick={(event) => onOpenHelpDesk(event.currentTarget)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-2 font-semibold text-navy underline decoration-navy/40 underline-offset-4 transition-colors hover:decoration-navy whitespace-nowrap"
            >
              Ask a human
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
