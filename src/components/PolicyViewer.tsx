import {
  DELIBERATE_POLICY_GAPS,
  POLICY_CLAUSES,
  type ClauseId,
} from '../lib/policy';
import { CitationChip } from './CitationChip';

interface PolicyViewerProps {
  citedClauses: readonly ClauseId[];
  highlightedClause?: ClauseId | null;
  onSelectClause: (clauseId: ClauseId, trigger: HTMLButtonElement | null) => void;
}

export function PolicyViewer({
  citedClauses,
  highlightedClause = null,
  onSelectClause,
}: PolicyViewerProps) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-ink-muted">
          Select a citation chip to highlight the clause in the policy sheet.
        </p>
        <div
          className="mt-2.5 flex flex-wrap gap-1.5"
          role="group"
          aria-label="Jump to policy clause"
        >
          {POLICY_CLAUSES.map((clause) => (
            <CitationChip
              key={clause.id}
              clauseId={clause.id}
              compact
              active={
                highlightedClause === clause.id ||
                citedClauses.includes(clause.id)
              }
              onSelect={onSelectClause}
            />
          ))}
        </div>
      </div>

      <ol className="divide-y divide-hairline border-t border-hairline">
        {POLICY_CLAUSES.map((clause) => {
          const isHighlighted = highlightedClause === clause.id;
          const isCited = isHighlighted || citedClauses.includes(clause.id);

          return (
            <li
              key={clause.id}
              data-policy-clause={clause.id}
              data-cited={isCited ? 'true' : 'false'}
              className={`py-2.5 transition-colors ${
                isCited
                  ? 'my-1 rounded-r-lg border-l-4 border-l-navy bg-navy-tint px-3'
                  : ''
              }`}
            >
              <button
                type="button"
                onClick={(event) =>
                  onSelectClause(clause.id, event.currentTarget)
                }
                aria-label={`Open policy sheet at clause ${clause.id}`}
                className="group w-full text-left focus-visible:outline-offset-4"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-sm font-medium text-navy tabular-nums group-hover:underline">
                    {clause.id}
                  </span>
                  {isCited && (
                    <span className="text-sm font-semibold text-navy">
                      Cited
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[15px] leading-snug text-ink">
                  {clause.rule}
                </p>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="border-t border-hairline pt-3">
        <h3 className="text-sm font-semibold text-ink">Deliberate gaps</h3>
        <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">
          {DELIBERATE_POLICY_GAPS.join(' · ')}
        </p>
      </div>
    </div>
  );
}
