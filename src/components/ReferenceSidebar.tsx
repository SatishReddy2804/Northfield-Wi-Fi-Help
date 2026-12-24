import { useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import {
  STRESS_TEST_SCENARIOS,
  type ClauseId,
} from '../lib/policy';
import { parseModelResponse } from '../lib/responseParser';
import {
  CORE_STRESS_TEST_IDS,
  evaluateStressTest,
  type CoreStressTestId,
  type StressTestEvaluation,
} from '../lib/stressTestRunner';
import { apiUrl } from '../lib/apiConfig';
import { PolicyViewer } from './PolicyViewer';

interface ReferenceSidebarProps {
  idPrefix: 'mobile' | 'desktop';
  citedClauses: readonly ClauseId[];
  highlightedClause?: ClauseId | null;
  onInspectClause: (clauseId: ClauseId, trigger: HTMLButtonElement | null) => void;
  onRunScenario: (question: string) => void;
  disabled: boolean;
}

type SidebarTab = 'policy' | 'tests';

interface VerificationState {
  status: 'idle' | 'running' | 'done' | 'error';
  evaluation?: StressTestEvaluation;
  errorMessage?: string;
}

function isCoreStressTestId(id: string): id is CoreStressTestId {
  return (CORE_STRESS_TEST_IDS as readonly string[]).includes(id);
}

export function ReferenceSidebar({
  idPrefix,
  citedClauses,
  highlightedClause = null,
  onInspectClause,
  onRunScenario,
  disabled,
}: ReferenceSidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>('policy');
  const [verifications, setVerifications] = useState<
    Partial<Record<CoreStressTestId, VerificationState>>
  >({});

  const tabPolicyId = `${idPrefix}-tab-policy`;
  const tabTestsId = `${idPrefix}-tab-tests`;
  const panelPolicyId = `${idPrefix}-panel-policy`;
  const panelTestsId = `${idPrefix}-panel-tests`;

  const verifyScenario = async (id: CoreStressTestId, question: string) => {
    setVerifications((prev) => ({
      ...prev,
      [id]: { status: 'running' },
    }));

    try {
      const response = await fetch(apiUrl('/api/ask'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });

      if (response.status === 429) {
        setVerifications((prev) => ({
          ...prev,
          [id]: {
            status: 'error',
            errorMessage: 'Rate limited — try verifying again shortly.',
          },
        }));
        return;
      }

      if (!response.ok) {
        setVerifications((prev) => ({
          ...prev,
          [id]: {
            status: 'error',
            errorMessage: 'Could not get an answer to check.',
          },
        }));
        return;
      }

      const payload = await response.json();
      const parsed = parseModelResponse(JSON.stringify(payload));
      const evaluation = evaluateStressTest(id, parsed);

      setVerifications((prev) => ({
        ...prev,
        [id]: { status: 'done', evaluation },
      }));
    } catch {
      setVerifications((prev) => ({
        ...prev,
        [id]: {
          status: 'error',
          errorMessage: 'Network error while checking scenario.',
        },
      }));
    }
  };

  return (
    <aside
      aria-label="Policy reference and stress tests"
      className="rounded-2xl border border-hairline bg-surface p-4 lg:sticky lg:top-20 lg:p-5"
    >
      <div
        role="tablist"
        aria-label="Reference views"
        className="flex gap-1 rounded-xl bg-surface-muted p-1"
      >
        <button
          role="tab"
          type="button"
          id={tabPolicyId}
          aria-selected={activeTab === 'policy'}
          aria-controls={panelPolicyId}
          onClick={() => setActiveTab('policy')}
          className={`min-h-[44px] flex-1 rounded-lg px-3 text-base font-medium transition-colors whitespace-nowrap ${
            activeTab === 'policy'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          Policy (P1–P7)
        </button>
        <button
          role="tab"
          type="button"
          id={tabTestsId}
          aria-selected={activeTab === 'tests'}
          aria-controls={panelTestsId}
          onClick={() => setActiveTab('tests')}
          className={`min-h-[44px] flex-1 rounded-lg px-3 text-base font-medium transition-colors whitespace-nowrap ${
            activeTab === 'tests'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          Stress tests
        </button>
      </div>

      {activeTab === 'policy' ? (
        <div
          role="tabpanel"
          id={panelPolicyId}
          aria-labelledby={tabPolicyId}
          className="mt-4"
        >
          <PolicyViewer
            citedClauses={citedClauses}
            highlightedClause={highlightedClause}
            onSelectClause={onInspectClause}
          />
        </div>
      ) : (
        <div
          role="tabpanel"
          id={panelTestsId}
          aria-labelledby={tabTestsId}
          className="mt-4"
        >
          <p className="text-sm leading-relaxed text-ink-muted">
            Ask a scenario directly or check one against the system prompt
            rules.
          </p>
          <ul className="mt-3 divide-y divide-hairline">
            {STRESS_TEST_SCENARIOS.map((scenario) => {
              const coreId = isCoreStressTestId(scenario.id)
                ? scenario.id
                : null;
              const checkState = coreId ? verifications[coreId] : undefined;

              return (
                <li key={scenario.id} className="py-4 first:pt-1">
                  <p className="text-sm font-semibold text-navy">
                    {scenario.type}
                  </p>
                  <p className="mt-1 text-base leading-snug text-ink">
                    “{scenario.question}”
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                    Expected: {scenario.expectedBehaviour}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onRunScenario(scenario.question)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-hairline bg-surface px-4 text-sm font-semibold text-navy transition-colors hover:border-navy hover:bg-navy-tint disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                    >
                      Run scenario
                    </button>
                    {coreId && (
                      <button
                        type="button"
                        disabled={checkState?.status === 'running'}
                        onClick={() =>
                          void verifyScenario(coreId, scenario.question)
                        }
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-navy/30 bg-navy-tint px-4 text-sm font-semibold text-navy transition-colors hover:border-navy hover:bg-navy hover:text-white disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                      >
                        {checkState?.status === 'running' && (
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                        )}
                        {checkState?.status === 'running'
                          ? 'Checking…'
                          : 'Check rules'}
                      </button>
                    )}
                  </div>

                  {checkState?.status === 'error' && (
                    <p
                      role="alert"
                      className="mt-2.5 text-sm font-medium text-danger"
                    >
                      {checkState.errorMessage}
                    </p>
                  )}

                  {checkState?.status === 'done' && checkState.evaluation && (
                    <div className="mt-3 rounded-xl border border-hairline bg-paper p-3">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                        {checkState.evaluation.passed ? (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-navy"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="h-4 w-4 shrink-0 text-danger"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {checkState.evaluation.passed
                            ? 'All rule checks passed'
                            : 'One or more rule checks failed'}
                        </span>
                      </p>
                      <ul className="mt-2 space-y-1.5 text-sm">
                        {checkState.evaluation.checks.map((check) => (
                          <li
                            key={check.label}
                            className="flex items-start gap-2 text-ink"
                          >
                            {check.passed ? (
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-navy"
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="mt-0.5 h-4 w-4 shrink-0 text-danger"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              <span className="font-medium">
                                {check.label}:
                              </span>{' '}
                              <span className="text-ink-muted">
                                {check.detail}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </aside>
  );
}
