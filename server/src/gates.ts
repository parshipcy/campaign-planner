import type { CampaignPlan } from "./types";

export function applyOptionSelection(
  plan: CampaignPlan,
  optionIds: string[],
  budgets?: Record<string, number>,
): string | null {
  const known = new Set(plan.options.map((option) => option.id));
  for (const id of optionIds) {
    if (!known.has(id)) return "Unknown campaign option";
  }
  if (budgets) {
    for (const [id, amount] of Object.entries(budgets)) {
      if (!known.has(id)) return "Unknown campaign option";
      if (!Number.isFinite(amount) || amount < 0) return "Invalid budget";
    }
  }
  for (const option of plan.options) {
    option.selected = optionIds.includes(option.id);
    const amount = budgets?.[option.id];
    if (amount !== undefined) {
      option.budget = amount;
    }
  }
  return null;
}

export function planApprovalError(plan: CampaignPlan): string | null {
  if (plan.status !== "draft") {
    return "Plan can only be approved from draft";
  }
  if (!plan.options.some((option) => option.selected)) {
    return "Select at least one campaign";
  }
  return null;
}

export function draftGenerationError(plan: CampaignPlan): string | null {
  if (plan.status === "draft") {
    return "Approve the plan before generating drafts";
  }
  if (plan.status !== "plan_approved") {
    return "Drafts already generated";
  }
  if (!plan.options.some((option) => option.selected)) {
    return "Select at least one campaign";
  }
  return null;
}

export function assetMutationError(plan: CampaignPlan): string | null {
  if (plan.status === "draft" || plan.status === "plan_approved") {
    return "Generate drafts before editing assets";
  }
  if (plan.status === "launched") {
    return "Launched campaigns cannot be edited";
  }
  return null;
}
