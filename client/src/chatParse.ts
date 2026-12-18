import type { Brief } from "./types";

export type ChatIntent =
  | { type: "create"; brief: Brief }
  | { type: "approve_plan" }
  | { type: "generate" }
  | { type: "approve_assets" }
  | { type: "launch" }
  | { type: "help" }
  | { type: "unknown" };

function defaultDatetime(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  d.setHours(18, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseCreate(text: string): Brief {
  const lower = text.toLowerCase();
  let eventType = "webinar";
  if (/open[-\s]?house/.test(lower)) eventType = "open-house";
  else if (/info[-\s]?session/.test(lower)) eventType = "info-session";

  let program = "Online MBA";
  const programMatch = text.match(
    /\b((?:online\s+)?(?:mba|ms|msc|llm|bba|btech|mtech)(?:\s+in\s+[a-z]+)?)\b/i,
  );
  if (programMatch?.[1]) program = programMatch[1].replace(/\s+/g, " ").trim();

  let audience = "Working professionals";
  const audienceMatch = text.match(
    /\bfor\s+([^,.]+?)(?:\s+with|\s+goal|\s+budget|,|$)/i,
  );
  if (audienceMatch?.[1] && !/webinar|open house|info session|mba/i.test(audienceMatch[1])) {
    audience = audienceMatch[1].trim().replace(/^the\s+/i, "");
    audience = audience.charAt(0).toUpperCase() + audience.slice(1);
  } else if (/alumni/i.test(text)) {
    audience = "Alumni";
  } else if (/undergrad/i.test(text)) {
    audience = "Undergraduates";
  }

  const goalMatch = text.match(
    /(?:goal|registrations?)\s*(?:of|:)?\s*(\d+)/i,
  ) ?? text.match(/\b(\d+)\s+registrations?\b/i);
  const registrationGoal = goalMatch ? Number(goalMatch[1]) : 100;

  const budgetMatch = text.match(
    /(?:budget|inr|₹)\s*(?:of|:)?\s*(\d[\d,]*)/i,
  );
  const paidBudget = budgetMatch
    ? Number(budgetMatch[1].replace(/,/g, ""))
    : 4000;

  const titleMatch = text.match(/(?:titled|called|title)\s+["']?([^"'.,]+)["']?/i);
  const eventLabel = eventType.replace("-", " ");
  const title = titleMatch?.[1]?.trim() ?? `${program} ${eventLabel}`;

  return {
    eventType,
    program,
    title,
    datetime: defaultDatetime(),
    audience,
    registrationGoal,
    paidBudget,
  };
}

export function parseChatIntent(raw: string): ChatIntent {
  const text = raw.trim();
  if (!text) return { type: "unknown" };
  const lower = text.toLowerCase();

  if (/^(help|what can you do|\?)$/.test(lower)) return { type: "help" };
  if (/\blaunch\b/.test(lower)) return { type: "launch" };
  if (/\bgenerate\b|\bdrafts?\b/.test(lower) && !/\bcreate\b|\bplan a\b/.test(lower)) {
    return { type: "generate" };
  }
  if (/\bapprove\b/.test(lower) && /\b(asset|all|drafts?)\b/.test(lower)) {
    return { type: "approve_assets" };
  }
  if (/\bapprove\b/.test(lower)) return { type: "approve_plan" };
  if (
    /\b(create|plan|brief|webinar|open[-\s]?house|info[-\s]?session)\b/.test(
      lower,
    )
  ) {
    return { type: "create", brief: parseCreate(text) };
  }
  return { type: "unknown" };
}
