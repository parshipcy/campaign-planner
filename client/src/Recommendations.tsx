import {
  estimatedRegistrations,
  formatInr,
  selectedBudgetTotal,
  selectedRegistrationTotal,
} from "./estimates";
import type { CampaignPlan } from "./types";

interface RecommendationsProps {
  plan: CampaignPlan;
  approving: boolean;
  onToggle: (optionId: string, selected: boolean) => void;
  onBudget: (optionId: string, budget: number) => void;
  onApprove: () => void;
}

export function Recommendations({
  plan,
  approving,
  onToggle,
  onBudget,
  onApprove,
}: RecommendationsProps) {
  const selectedRegs = selectedRegistrationTotal(plan.options);
  const selectedBudget = selectedBudgetTotal(plan.options);
  const goal = plan.brief.registrationGoal;
  const gap = goal - selectedRegs;
  const onTrack = selectedRegs >= goal;
  const selectedCount = plan.options.filter((option) => option.selected).length;
  const locked = plan.status !== "draft";

  return (
    <section className="panel">
      <h2>Recommended campaigns</h2>
      <p className="hint">
        {plan.brief.title} · {plan.brief.program} · paid budget{" "}
        {formatInr(plan.brief.paidBudget)}
      </p>

      <div className="option-grid">
        {plan.options.map((option) => {
          const estimate = estimatedRegistrations(option);
          return (
            <article
              key={option.id}
              className={option.selected ? "option-card selected" : "option-card"}
            >
              <div className="option-head">
                <input
                  type="checkbox"
                  checked={option.selected}
                  disabled={locked}
                  aria-label={`Select ${option.channel}`}
                  onChange={(e) => onToggle(option.id, e.target.checked)}
                />
                <span>{option.channel}</span>
                <span className="cpr">CPR {formatInr(option.costPerRegistration)}</span>
              </div>
              <p>
                <strong>Audience.</strong> {option.audience}
              </p>
              <p>
                <strong>Why.</strong> {option.reason}
              </p>
              <label>
                Budget (INR)
                <input
                  type="number"
                  min={0}
                  value={option.budget}
                  disabled={locked}
                  onChange={(e) => onBudget(option.id, Number(e.target.value))}
                />
              </label>
              <p className="estimate">
                Est. registrations: <strong>{estimate}</strong>
              </p>
            </article>
          );
        })}
      </div>

      <div className={onTrack ? "totals on-track" : "totals behind"}>
        <div>
          Selected estimate: <strong>{selectedRegs}</strong> of {goal} goal
        </div>
        <div>
          Selected spend: {formatInr(selectedBudget)} of{" "}
          {formatInr(plan.brief.paidBudget)} paid budget
        </div>
        <div>
          {onTrack
            ? `On track by ${selectedRegs - goal} registrations.`
            : `Short of goal by ${gap} registrations. Select more channels or raise budgets.`}
        </div>
      </div>

      {locked ? (
        <p className="lock-note">
          Plan approved. Channel mix and budgets are locked.
        </p>
      ) : (
        <div className="approve-row">
          <button
            type="button"
            disabled={approving || selectedCount === 0}
            onClick={onApprove}
          >
            {approving ? "Approving…" : "Approve plan"}
          </button>
          {selectedCount === 0 ? (
            <span className="hint inline-hint">
              Select at least one campaign to approve.
            </span>
          ) : (
            <span className="hint inline-hint">
              {selectedCount} campaign{selectedCount === 1 ? "" : "s"} selected.
            </span>
          )}
        </div>
      )}
    </section>
  );
}
