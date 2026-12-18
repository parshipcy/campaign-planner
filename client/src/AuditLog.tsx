import type { AuditEvent } from "./types";

const ACTION_LABELS: Record<string, string> = {
  plan_created: "Created plan",
  option_updated: "Updated campaign mix",
  plan_approved: "Approved plan",
  drafts_generated: "Generated drafts",
  asset_edited: "Edited asset",
  asset_regenerated: "Regenerated asset",
  asset_approved: "Approved asset",
  launched: "Launched campaigns",
  plan_deleted: "Deleted plan",
};

interface AuditLogProps {
  events: AuditEvent[];
}

export function AuditLog({ events }: AuditLogProps) {
  return (
    <section className="panel">
      <h2>Audit log</h2>
      {events.length === 0 ? (
        <p className="empty">No actions recorded for this plan yet.</p>
      ) : (
        <ol className="audit-list">
          {events.map((event) => (
            <li key={event.id}>
              <div className="audit-action">
                {ACTION_LABELS[event.action] ?? event.action}
              </div>
              <div className="audit-meta">
                {event.userName} ({event.userEmail}) · {event.role} ·{" "}
                {new Date(event.timestamp).toLocaleString()}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
