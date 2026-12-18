import { randomUUID } from "crypto";
import type { AuditEvent, CampaignPlan, Database, User } from "./types";
import { findUser } from "./users";

export interface AuditEventView extends AuditEvent {
  userName: string;
  userEmail: string;
}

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

export function listPlanAudit(db: Database, planId: string): AuditEventView[] {
  return db.audit
    .filter((event) => event.planId === planId)
    .slice()
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map((event) => {
      const user = findUser(event.userId);
      return {
        ...event,
        userName: user?.name ?? event.userId,
        userEmail: user?.email ?? "",
      };
    });
}
