import type { ClauseId } from '../lib/policy';

interface CitationChipProps {
  clauseId: ClauseId;
  active?: boolean;
  compact?: boolean;
  onSelect: (clauseId: ClauseId, trigger: HTMLButtonElement | null) => void;
}

export function CitationChip({
  clauseId,
  active = false,
  compact = false,
  onSelect,
}: CitationChipProps) {
  return (
    <button
      type="button"
      onClick={(event) => onSelect(clauseId, event.currentTarget)}
      aria-label={`Show policy clause ${clauseId}`}
      aria-pressed={active || undefined}
      className={`inline-flex min-h-[44px] items-center justify-center rounded-lg border font-mono text-sm font-medium transition-colors whitespace-nowrap tabular-nums ${
        compact ? 'min-w-[44px] px-2.5' : 'px-3.5'
      } ${
        active
          ? 'border-navy bg-navy text-white hover:bg-navy-hover'
          : 'border-navy/30 bg-navy-tint text-navy hover:border-navy hover:bg-navy hover:text-white'
      }`}
    >
      {compact ? clauseId : `Clause ${clauseId}`}
    </button>
  );
}
