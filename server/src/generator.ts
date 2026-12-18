import { randomUUID } from "crypto";
import type { Asset, AssetContent, Brief, CampaignPlan } from "./types";

export interface TextGenerator {
  generateAd(channel: string, brief: Brief): AssetContent;
  generateLandingPage(brief: Brief): AssetContent;
  generateForm(brief: Brief): AssetContent;
}

function clip(text: string, max: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max);
}

function emptyFields(): AssetContent["fields"] {
  return [];
}

export class TemplateGenerator implements TextGenerator {
  generateAd(channel: string, brief: Brief): AssetContent {
    const event = brief.eventType.replace("-", " ");
    switch (channel) {
      case "Google Search":
        return {
          headline: clip(`${brief.program} ${event}`, 30),
          description: clip(
            `Register for ${brief.title} at Connected University.`,
            90,
          ),
          body: "",
          fields: emptyFields(),
        };
      case "LinkedIn":
        return {
          headline: clip(`${brief.program} ${event} for ${brief.audience}`, 70),
          description: clip(
            `Join peers at Connected University. Learn about ${brief.program}.`,
            150,
          ),
          body: `Reserve your seat for ${brief.title} on ${brief.datetime}. This session is designed for ${brief.audience}.`,
          fields: emptyFields(),
        };
      case "Email":
        return {
          headline: clip(`You're invited: ${brief.title}`, 80),
          description: clip(
            `${brief.program} ${event} at Connected University`,
            90,
          ),
          body: `Hello,\n\nJoin us for ${brief.title} on ${brief.datetime}. This ${event} is for ${brief.audience} exploring ${brief.program}.\n\nRegister with your example.edu or personal email.\n\nConnected University Admissions`,
          fields: emptyFields(),
        };
      case "Organic social":
        return {
          headline: clip(`${brief.title}`, 80),
          description: clip(
            `Save the date for our ${brief.program} ${event}.`,
            140,
          ),
          body: `${brief.audience} are invited to ${brief.title} on ${brief.datetime}. Register on the Connected University event page.`,
          fields: emptyFields(),
        };
      case "Retargeting":
        return {
          headline: clip(`Still considering ${brief.program}?`, 70),
          description: clip(
            `Finish registering for ${brief.title}. Seats are limited.`,
            150,
          ),
          body: `You viewed ${brief.program}. Join the ${event} on ${brief.datetime} at Connected University.`,
          fields: emptyFields(),
        };
      default:
        return {
          headline: clip(`${brief.title}`, 70),
          description: clip(
            `${brief.program} ${event} for ${brief.audience}.`,
            150,
          ),
          body: `Join Connected University for ${brief.title} on ${brief.datetime}. Register to get event details by email.`,
          fields: emptyFields(),
        };
    }
  }

  generateLandingPage(brief: Brief): AssetContent {
    const event = brief.eventType.replace("-", " ");
    return {
      headline: brief.title,
      description: `${brief.program} ${event} for ${brief.audience}`,
      body: `Connected University invites ${brief.audience} to ${brief.title} on ${brief.datetime}. Learn how ${brief.program} is structured, meet faculty, and get answers to application questions. Register below. Fictional demo — example.edu only.`,
      fields: emptyFields(),
    };
  }

  generateForm(brief: Brief): AssetContent {
    return {
      headline: `Register: ${brief.title}`,
      description: `We'll use this to confirm your seat for the ${brief.program} ${brief.eventType.replace("-", " ")}.`,
      body: "Required: name, email, and consent to email you about this event.",
      fields: [
        { name: "full_name", type: "text", required: true },
        { name: "email", type: "email", required: true },
        { name: "email_consent", type: "checkbox", required: true },
      ],
    };
  }
}

const templateGenerator = new TemplateGenerator();

export function getTextGenerator(): TextGenerator {
  return templateGenerator;
}

export function buildDraftAssets(plan: CampaignPlan): Asset[] {
  const generator = getTextGenerator();
  const ads: Asset[] = plan.options
    .filter((option) => option.selected)
    .map((option) => ({
      id: randomUUID(),
      kind: "ad" as const,
      channel: option.channel,
      content: generator.generateAd(option.channel, plan.brief),
      approved: false,
    }));

  return [
    ...ads,
    {
      id: randomUUID(),
      kind: "landing",
      channel: null,
      content: generator.generateLandingPage(plan.brief),
      approved: false,
    },
    {
      id: randomUUID(),
      kind: "form",
      channel: null,
      content: generator.generateForm(plan.brief),
      approved: false,
    },
  ];
}

export function regenerateAssetContent(asset: Asset, brief: Brief): AssetContent {
  const generator = getTextGenerator();
  if (asset.kind === "landing") return generator.generateLandingPage(brief);
  if (asset.kind === "form") return generator.generateForm(brief);
  return generator.generateAd(asset.channel ?? "Meta", brief);
}
