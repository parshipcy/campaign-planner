import { randomUUID } from "crypto";
import type { Brief, ChannelOption } from "./types";

interface ChannelTemplate {
  channel: string;
  costPerRegistration: number;
  paidShare: number;
  audience: (brief: Brief) => string;
  reason: (brief: Brief) => string;
}

const CHANNELS: ChannelTemplate[] = [
  {
    channel: "Meta",
    costPerRegistration: 22,
    paidShare: 0.35,
    audience: (brief) =>
      `Lookalikes of ${brief.audience} interested in ${brief.program}`,
    reason: (brief) =>
      `Meta reaches ${brief.audience.toLowerCase()} at volume for a ${brief.eventType} and is usually the cheapest paid registration.`,
  },
  {
    channel: "LinkedIn",
    costPerRegistration: 48,
    paidShare: 0.25,
    audience: (brief) =>
      `Job-title and industry targeting for ${brief.audience} considering ${brief.program}`,
    reason: (brief) =>
      `LinkedIn is the right professional context for ${brief.program} and supports a higher-intent ${brief.eventType} audience.`,
  },
  {
    channel: "Google Search",
    costPerRegistration: 35,
    paidShare: 0.25,
    audience: (brief) =>
      `People searching for ${brief.program} or a ${brief.eventType} near the event date`,
    reason: (brief) =>
      `Search captures demand already looking for ${brief.program}, so spend converts closer to the registration goal.`,
  },
  {
    channel: "Retargeting",
    costPerRegistration: 16,
    paidShare: 0.15,
    audience: (brief) =>
      `Recent site and ad visitors who viewed ${brief.program} but did not register`,
    reason: () =>
      "Retargeting is the lowest cost-per-registration paid channel and recovers people who already showed interest.",
  },
  {
    channel: "Organic social",
    costPerRegistration: 12,
    paidShare: 0,
    audience: (brief) =>
      `Connected University followers and alumni who match ${brief.audience}`,
    reason: (brief) =>
      `Organic posts cost no paid budget and still seed awareness for ${brief.title}.`,
  },
  {
    channel: "Email",
    costPerRegistration: 8,
    paidShare: 0,
    audience: (brief) => `Inquiry and prospect list for ${brief.program}`,
    reason: (brief) =>
      `Email reaches known prospects for this ${brief.eventType} without using paid budget.`,
  },
];

export function estimatedRegistrations(
  budget: number,
  costPerRegistration: number,
): number {
  if (costPerRegistration <= 0) return 0;
  return Math.floor(budget / costPerRegistration);
}

export function generateRecommendations(brief: Brief): ChannelOption[] {
  const paid = CHANNELS.filter((channel) => channel.paidShare > 0);
  const unpaid = CHANNELS.filter((channel) => channel.paidShare === 0);
  const totalPaid = Math.round(brief.paidBudget);
  let allocated = 0;

  const paidOptions = paid.map((channel, index) => {
    const isLast = index === paid.length - 1;
    const budget = isLast
      ? Math.max(0, totalPaid - allocated)
      : Math.round(totalPaid * channel.paidShare);
    if (!isLast) allocated += budget;
    return toOption(channel, brief, budget, true);
  });

  const unpaidOptions = unpaid.map((channel) =>
    toOption(channel, brief, 0, false),
  );

  return [...paidOptions, ...unpaidOptions];
}

function toOption(
  channel: ChannelTemplate,
  brief: Brief,
  budget: number,
  selected: boolean,
): ChannelOption {
  return {
    id: randomUUID(),
    channel: channel.channel,
    audience: channel.audience(brief),
    reason: channel.reason(brief),
    budget,
    costPerRegistration: channel.costPerRegistration,
    selected,
  };
}
