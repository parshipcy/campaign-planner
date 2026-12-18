import type { Asset, CampaignPlan, LiveCampaign } from "./types";

export const GOOGLE_HEADLINE_LIMIT = 30;
export const GOOGLE_DESCRIPTION_LIMIT = 90;

const PROMISE_PATTERNS = [
  /guaranteed admission/i,
  /guaranteed acceptance/i,
  /you will be admitted/i,
  /you'll be admitted/i,
  /you will get in/i,
  /you'll get in/i,
  /100%\s*job/i,
  /guaranteed job/i,
  /guaranteed placement/i,
  /guaranteed outcome/i,
];

export function validateAsset(asset: Asset): string[] {
  const errors: string[] = [];
  const { headline, description, body } = asset.content;
  const copy = `${headline}\n${description}\n${body}`;

  if (asset.kind === "ad" && asset.channel === "Google Search") {
    if (headline.length > GOOGLE_HEADLINE_LIMIT) {
      errors.push(`Google headline exceeds ${GOOGLE_HEADLINE_LIMIT} characters`);
    }
    if (description.length > GOOGLE_DESCRIPTION_LIMIT) {
      errors.push(
        `Google description exceeds ${GOOGLE_DESCRIPTION_LIMIT} characters`,
      );
    }
  }

  if (PROMISE_PATTERNS.some((pattern) => pattern.test(copy))) {
    errors.push("Copy must not promise admission or outcomes");
  }

  if (asset.kind === "form") {
    const hasConsent = asset.content.fields.some(
      (field) => field.name === "email_consent",
    );
    if (!hasConsent) {
      errors.push("Form must include an email-consent field");
    }
  }

  return errors;
}

export function validateAllAssets(
  plan: CampaignPlan,
): { assetId: string; errors: string[] }[] {
  return plan.assets
    .map((asset) => ({ assetId: asset.id, errors: validateAsset(asset) }))
    .filter((item) => item.errors.length > 0);
}

export function refreshDraftStatus(plan: CampaignPlan): void {
  if (plan.status === "launched" || plan.assets.length === 0) return;
  const allApproved = plan.assets.every((asset) => asset.approved);
  plan.status = allApproved ? "ready_to_launch" : "assets_drafted";
}

export function launchError(
  plan: CampaignPlan,
  confirm: boolean,
): string | null {
  if (!confirm) return "Confirmation required to launch";
  if (plan.status === "launched") return "Campaigns already launched";
  if (plan.status === "draft" || plan.status === "plan_approved") {
    return "Generate and approve drafts before launch";
  }
  if (plan.assets.length === 0) return "No assets to launch";
  if (!plan.assets.every((asset) => asset.approved)) {
    return "Every asset must be approved before launch";
  }
  if (validateAllAssets(plan).length > 0) {
    return "Assets failed compliance checks";
  }
  return null;
}

export function buildLiveSnapshot(plan: CampaignPlan): LiveCampaign[] {
  return plan.assets.map((asset) => {
    const option = plan.options.find(
      (item) => item.selected && item.channel === asset.channel,
    );
    const channel =
      asset.channel ??
      (asset.kind === "landing" ? "Landing page" : "Registration form");
    return {
      channel,
      kind: asset.kind,
      budget: option?.budget ?? 0,
      headline: asset.content.headline,
    };
  });
}
