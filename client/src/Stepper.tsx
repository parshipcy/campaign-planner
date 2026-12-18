import type { CampaignPlan, PlanStatus } from "./types";

const STATUS_RANK: Record<PlanStatus, number> = {
  draft: 1,
  plan_approved: 2,
  assets_drafted: 3,
  ready_to_launch: 4,
  launched: 5,
};

const STEPS = [
  { id: "brief", label: "Brief", doneAt: 1, currentAt: [0] },
  { id: "plan", label: "Plan", doneAt: 2, currentAt: [1] },
  { id: "drafts", label: "Drafts", doneAt: 4, currentAt: [2, 3] },
  { id: "launch", label: "Launch", doneAt: 5, currentAt: [4] },
] as const;

function stepClass(doneAt: number, currentAt: readonly number[], rank: number) {
  if (rank >= doneAt) return "done";
  if (currentAt.includes(rank)) return "current";
  return "";
}

export function Stepper({ plan }: { plan: CampaignPlan | null }) {
  const rank = plan ? STATUS_RANK[plan.status] : 0;

  return (
    <ol className="stepper">
      {STEPS.map((step) => {
        const className = stepClass(step.doneAt, step.currentAt, rank);
        return (
          <li key={step.id} className={className}>
            {className === "done" ? (
              <span className="tick" aria-hidden="true">
                ✓
              </span>
            ) : null}
            {step.label}
          </li>
        );
      })}
    </ol>
  );
}
