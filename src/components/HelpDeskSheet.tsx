import { useEffect, useRef } from 'react';
import { Clock, MapPin, X } from 'lucide-react';
import { HELP_DESK_DETAILS } from '../lib/policy';

interface HelpDeskSheetProps {
  open: boolean;
  onClose: () => void;
  onViewClauseP7: () => void;
}

export function HelpDeskSheet({
  open,
  onClose,
  onViewClauseP7,
}: HelpDeskSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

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
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-desk-sheet-title"
    >
      <div
        className="backdrop-enter fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={sheetRef}
        className="sheet-enter relative z-10 w-full max-w-md overflow-hidden rounded-t-3xl border border-hairline bg-surface shadow-2xl sm:rounded-2xl"
      >
        <div className="flex justify-center pt-3 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-hairline" />
        </div>

        <div className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-4 sm:px-6">
          <div>
            <h2
              id="help-desk-sheet-title"
              className="font-serif text-xl font-semibold text-ink sm:text-2xl"
            >
              Ask a human
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              {HELP_DESK_DETAILS.name} · Clause {HELP_DESK_DETAILS.clauseId}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close IT Help Desk details"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface text-ink transition-colors hover:bg-surface-muted"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 px-5 py-5 sm:px-6">
          <p className="text-base leading-relaxed text-ink">
            Visit the IT Help Desk in person for Wi-Fi problems, password
            resets (bring your college ID card), or questions this policy does
            not answer.
          </p>

          <dl className="divide-y divide-hairline border-y border-hairline">
            <div className="flex items-start gap-3 py-3.5">
              <MapPin
                className="mt-0.5 h-5 w-5 shrink-0 text-navy"
                aria-hidden="true"
              />
              <div>
                <dt className="text-sm font-medium text-ink-muted">Location</dt>
                <dd className="text-base font-semibold text-ink">
                  {HELP_DESK_DETAILS.location}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3 py-3.5">
              <Clock
                className="mt-0.5 h-5 w-5 shrink-0 text-navy"
                aria-hidden="true"
              />
              <div>
                <dt className="text-sm font-medium text-ink-muted">Hours</dt>
                <dd className="text-base font-semibold text-ink tabular-nums">
                  {HELP_DESK_DETAILS.hours}
                </dd>
              </div>
            </div>
          </dl>

          <p className="text-sm leading-relaxed text-ink-muted">
            {HELP_DESK_DETAILS.note}
          </p>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onViewClauseP7}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-hairline bg-surface px-4 text-base font-medium text-navy transition-colors hover:bg-navy-tint whitespace-nowrap"
            >
              Show policy clause P7
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-navy px-5 text-base font-medium text-white transition-colors hover:bg-navy-hover whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
