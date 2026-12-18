import type { Asset } from "./types";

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
  const { headline, description, body, fields } = asset.content;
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
    const hasConsent = fields.some((field) => field.name === "email_consent");
    if (!hasConsent) {
      errors.push("Form must include an email-consent field");
    }
  }

  return errors;
}
