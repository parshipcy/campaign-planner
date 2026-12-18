import { formatInr } from "./estimates";
import type { CampaignPlan } from "./types";

interface LaunchProps {
  plan: CampaignPlan;
  launching: boolean;
  confirming: boolean;
  onAskConfirm: () => void;
  onCancel: () => void;
  onLaunch: () => void;
}

export function Launch({
  plan,
  launching,
  confirming,
  onAskConfirm,
  onCancel,
  onLaunch,
}: LaunchProps) {
  const allApproved =
    plan.assets.length > 0 && plan.assets.every((asset) => asset.approved);
  const launched = plan.status === "launched";
  const live = plan.live ?? [];

  return (
    <section className="panel">
      <h2>Launch</h2>
      {launched ? (
        <>
          <p className="lock-note">
            Campaigns went live
            {plan.launchedAt
              ? ` on ${new Date(plan.launchedAt).toLocaleString()}`
              : ""}
            . This is a simulated launch.
          </p>
          <ul className="live-list">
            {live.map((item) => (
              <li key={`${item.kind}-${item.channel}`}>
                <strong>{item.channel}</strong>
                <span>
                  {item.kind} · {formatInr(item.budget)}
                </span>
                <div>{item.headline}</div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="hint">
            {allApproved
              ? "All assets are approved. Confirm to simulate launch."
              : "Approve every ad, the landing page, and the form before launch."}
          </p>
          {confirming ? (
            <div className="confirm-box">
              <p>
                Launch {plan.assets.length} assets for {plan.brief.title}? This
                cannot be undone in the demo.
              </p>
              <div className="approve-row">
                <button type="button" disabled={launching} onClick={onLaunch}>
                  {launching ? "Launching…" : "Confirm launch"}
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={launching}
                  onClick={onCancel}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button type="button" disabled={!allApproved} onClick={onAskConfirm}>
              Launch campaigns
            </button>
          )}
        </>
      )}
    </section>
  );
}
