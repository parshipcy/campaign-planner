import { randomUUID } from "crypto";
import type { AuditEvent, CampaignPlan, Database, User } from "./types";

export function appendAudit(
  db: Database,
  user: User,
  action: string,
  planId: string,
  assetId: string | null = null,
): AuditEvent {
  const event: AuditEvent = {
    id: randomUUID(),
    userId: user.id,
    role: user.role,
    action,
    planId,
    assetId,
    timestamp: new Date().toISOString(),
  };
  db.audit.push(event);
  return event;
}

export function touchPlan(plan: CampaignPlan): void {
  plan.updatedAt = new Date().toISOString();
}
