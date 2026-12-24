import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import {
  DELIBERATE_POLICY_GAPS,
  POLICY_CLAUSES,
  type ClauseId,
} from '../lib/policy';

interface PolicySheetProps {
  open: boolean;
  highlightedClause: ClauseId | null;
  citedClauses: readonly ClauseId[];
  onClose: () => void;
}

export function PolicySheet({
  open,
  highlightedClause,
  citedClauses,
  onClose,
}: PolicySheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const clauseRefs = useRef<Partial<Record<ClauseId, HTMLLIElement | null>>>({});

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus the close button for predictable keyboard entry, then scroll the cited clause into view.
    closeButtonRef.current?.focus();

    if (highlightedClause) {
      const target = clauseRefs.current[highlightedClause];
      if (target) {
        requestAnimationFrame(() => {
          target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && sheetRef.current) {
        const focusable = sheetRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) {
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, highlightedClause, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-sheet-title"
    >
      <div
        className="backdrop-enter fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={sheetRef}
        className="sheet-enter relative z-10 flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-hairline bg-surface shadow-2xl sm:rounded-2xl"
      >
        {/* Mobile grab handle affordance */}
        <div className="flex justify-center pt-3 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-hairline" />
        </div>

        <div className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-4 sm:px-6">
          <div>
            <h2
              id="policy-sheet-title"
              className="font-serif text-xl font-semibold text-ink sm:text-2xl"
            >
              Northfield Wi-Fi Policy
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Fictional college policy · Clauses P1–P7
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close policy sheet"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:bg-surface-muted"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          <ol className="divide-y divide-hairline">
            {POLICY_CLAUSES.map((clause) => {
              const isHighlighted = highlightedClause === clause.id;
              const isCited = isHighlighted || citedClauses.includes(clause.id);

              return (
                <li
                  key={clause.id}
                  ref={(el) => {
                    clauseRefs.current[clause.id] = el;
                  }}
                  data-clause-id={clause.id}
                  data-highlighted={isHighlighted ? 'true' : 'false'}
                  data-cited={isCited ? 'true' : 'false'}
                  className={`scroll-my-8 py-4 transition-colors ${
                    isHighlighted
                      ? 'my-1 rounded-r-lg border-l-4 border-l-navy bg-navy-tint px-4'
                      : isCited
                        ? 'my-1 rounded-r-lg border-l-2 border-l-navy/50 bg-navy-tint/55 px-4'
                        : ''
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-mono text-sm font-medium text-navy tabular-nums">
                      Clause {clause.id}
                    </span>
                    {isCited && (
                      <span className="text-sm font-semibold text-navy">
                        Cited
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-base leading-relaxed text-ink">
                    {clause.rule}
                  </p>
                </li>
              );
            })}
          </ol>

          <div className="mt-6 border-t border-hairline pt-4">
            <h3 className="text-sm font-semibold text-ink">
              Not covered by this policy
            </h3>
            <p className="mt-1 text-base leading-relaxed text-ink-muted">
              This policy says nothing about{' '}
              {DELIBERATE_POLICY_GAPS.join(', ').toLowerCase()}. For those
              questions, contact the IT Help Desk using the details in Clause P7.
            </p>
          </div>
        </div>

        <div className="flex justify-end border-t border-hairline bg-paper px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-navy px-6 text-base font-medium text-white transition-colors hover:bg-navy-hover whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
