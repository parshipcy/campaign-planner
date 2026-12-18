import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { api, ApiError, getStoredUserId, setStoredUserId } from "./api";
import { AuditLog } from "./AuditLog";
import { ChatPanel } from "./ChatPanel";
import { formatInr } from "./estimates";
import { Drafts } from "./Drafts";
import { Launch } from "./Launch";
import { Recommendations } from "./Recommendations";
import { Stepper } from "./Stepper";
import type { AssetContent, AuditEvent, Brief, CampaignPlan, User } from "./types";
import "./App.css";

const emptyBrief: Brief = {
  eventType: "webinar",
  program: "Online MBA",
  title: "",
  datetime: "",
  audience: "Working professionals",
  registrationGoal: 100,
  paidBudget: 4000,
};

function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [plans, setPlans] = useState<CampaignPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [brief, setBrief] = useState<Brief>(emptyBrief);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);
  const [confirmingLaunch, setConfirmingLaunch] = useState(false);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const budgetTimers = useRef<Record<string, number>>({});

  const selectedPlan =
    plans.find((plan) => plan.id === selectedPlanId) ?? null;

  function replacePlan(next: CampaignPlan) {
    setPlans((current) =>
      current.map((plan) => (plan.id === next.id ? next : plan)),
    );
  }

  async function loadSession(userId: string) {
    setError(null);
    setBlocked(false);
    setStoredUserId(userId);
    try {
      const me = await api<{ user: User }>("/api/me");
      setUser(me.user);
      if (me.user.role !== "marketing") {
        setBlocked(true);
        setPlans([]);
        setSelectedPlanId(null);
        setAudit([]);
        return;
      }
      const data = await api<{ plans: CampaignPlan[] }>("/api/plans");
      setPlans(data.plans);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setBlocked(true);
        setPlans([]);
        setSelectedPlanId(null);
        setAudit([]);
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }

  useEffect(() => {
    api<{ users: User[] }>("/api/users")
      .then((data) => setUsers(data.users))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Failed to load users");
      });
    void loadSession(getStoredUserId());
  }, []);

  async function loadAudit(planId: string) {
    try {
      const data = await api<{ events: AuditEvent[] }>(
        `/api/plans/${planId}/audit`,
      );
      setAudit(data.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load audit");
    }
  }

  async function openPlan(planId: string) {
    setError(null);
    setConfirmingLaunch(false);
    setSelectedPlanId(planId);
    try {
      const data = await api<{ plan: CampaignPlan }>(`/api/plans/${planId}`);
      replacePlan(data.plan);
      setPlans((current) => {
        if (current.some((plan) => plan.id === data.plan.id)) {
          return current.map((plan) =>
            plan.id === data.plan.id ? data.plan : plan,
          );
        }
        return [data.plan, ...current];
      });
      await loadAudit(planId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load plan");
    }
  }

  async function createPlan(nextBrief: Brief) {
    setSaving(true);
    setError(null);
    try {
      const data = await api<{ plan: CampaignPlan }>("/api/plans", {
        method: "POST",
        body: JSON.stringify(nextBrief),
      });
      setPlans((current) => [data.plan, ...current]);
      setSelectedPlanId(data.plan.id);
      setBrief({ ...emptyBrief, title: "" });
      await loadAudit(data.plan.id);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setBlocked(true);
      }
      setError(err instanceof Error ? err.message : "Could not create plan");
      throw err;
    } finally {
      setSaving(false);
    }
  }

  async function onCreate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await createPlan(brief);
    } catch {
      /* error already shown */
    }
  }

  async function patchOption(
    optionId: string,
    body: { budget?: number; selected?: boolean },
  ) {
    if (!selectedPlanId) return;
    setError(null);
    try {
      const data = await api<{ plan: CampaignPlan }>(
        `/api/plans/${selectedPlanId}/options/${optionId}`,
        { method: "PATCH", body: JSON.stringify(body) },
      );
      replacePlan(data.plan);
      await loadAudit(selectedPlanId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update option");
    }
  }

  function onBudgetLocal(optionId: string, budget: number) {
    if (!selectedPlan) return;
    replacePlan({
      ...selectedPlan,
      options: selectedPlan.options.map((option) =>
        option.id === optionId ? { ...option, budget } : option,
      ),
    });
  }

  async function approvePlan() {
    if (!selectedPlan) return;
    const optionIds = selectedPlan.options
      .filter((option) => option.selected)
      .map((option) => option.id);
    if (optionIds.length === 0) {
      const err = new Error("Select at least one campaign");
      setError(err.message);
      throw err;
    }

    const budgets = Object.fromEntries(
      selectedPlan.options.map((option) => [option.id, option.budget]),
    );
    Object.values(budgetTimers.current).forEach((timer) =>
      window.clearTimeout(timer),
    );
    setApproving(true);
    setError(null);
    try {
      const data = await api<{ plan: CampaignPlan }>(
        `/api/plans/${selectedPlan.id}/approve-plan`,
        { method: "POST", body: JSON.stringify({ optionIds, budgets }) },
      );
      replacePlan(data.plan);
      await generateDrafts(data.plan.id);
      await loadAudit(data.plan.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve plan");
      throw err;
    } finally {
      setApproving(false);
    }
  }

  async function generateDrafts(planId = selectedPlanId) {
    if (!planId) return;
    setGenerating(true);
    setError(null);
    try {
      const data = await api<{ plan: CampaignPlan }>(
        `/api/plans/${planId}/generate-drafts`,
        { method: "POST" },
      );
      replacePlan(data.plan);
      await loadAudit(planId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate drafts");
      throw err;
    } finally {
      setGenerating(false);
    }
  }

  async function saveAsset(assetId: string, content: AssetContent) {
    if (!selectedPlanId) return;
    setBusyAssetId(assetId);
    setError(null);
    try {
      const data = await api<{ plan: CampaignPlan }>(
        `/api/plans/${selectedPlanId}/assets/${assetId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            headline: content.headline,
            description: content.description,
            body: content.body,
          }),
        },
      );
      replacePlan(data.plan);
      await loadAudit(selectedPlanId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save asset");
    } finally {
      setBusyAssetId(null);
    }
  }

  async function regenerateAsset(assetId: string) {
    if (!selectedPlanId) return;
    setBusyAssetId(assetId);
    setError(null);
    try {
      const data = await api<{ plan: CampaignPlan }>(
        `/api/plans/${selectedPlanId}/assets/${assetId}/regenerate`,
        { method: "POST" },
      );
      replacePlan(data.plan);
      await loadAudit(selectedPlanId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not regenerate asset",
      );
    } finally {
      setBusyAssetId(null);
    }
  }

  async function approveAsset(assetId: string) {
    if (!selectedPlanId) return;
    setBusyAssetId(assetId);
    setError(null);
    try {
      const data = await api<{ plan: CampaignPlan }>(
        `/api/plans/${selectedPlanId}/assets/${assetId}/approve`,
        { method: "POST" },
      );
      replacePlan(data.plan);
      await loadAudit(selectedPlanId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve asset");
      throw err;
    } finally {
      setBusyAssetId(null);
    }
  }

  async function deletePlan(planId: string, title: string) {
    if (!window.confirm(`Delete “${title}”? This cannot be undone.`)) return;
    setDeletingPlanId(planId);
    setError(null);
    try {
      await api(`/api/plans/${planId}`, { method: "DELETE" });
      setPlans((current) => current.filter((plan) => plan.id !== planId));
      if (selectedPlanId === planId) {
        setSelectedPlanId(null);
        setAudit([]);
        setConfirmingLaunch(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete plan");
    } finally {
      setDeletingPlanId(null);
    }
  }

  async function launchPlan() {
    if (!selectedPlanId) return;
    setLaunching(true);
    setError(null);
    try {
      const data = await api<{ plan: CampaignPlan }>(
        `/api/plans/${selectedPlanId}/launch`,
        { method: "POST", body: JSON.stringify({ confirm: true }) },
      );
      replacePlan(data.plan);
      setConfirmingLaunch(false);
      await loadAudit(selectedPlanId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not launch");
      throw err;
    } finally {
      setLaunching(false);
    }
  }

  async function approveAllAssets() {
    if (!selectedPlan) return;
    for (const asset of selectedPlan.assets) {
      if (!asset.approved) {
        await approveAsset(asset.id);
      }
    }
  }

  function onSelectedLocal(optionId: string, selected: boolean) {
    if (!selectedPlan) return;
    replacePlan({
      ...selectedPlan,
      options: selectedPlan.options.map((option) =>
        option.id === optionId ? { ...option, selected } : option,
      ),
    });
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Connected University</h1>
          <p className="subheading">Campaign Planner</p>
        </div>
        <label className="role-switch">
          Signed in as
          <select
            value={user?.id ?? getStoredUserId()}
            onChange={(e) => void loadSession(e.target.value)}
          >
            {users.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.role})
              </option>
            ))}
          </select>
          {user ? <span className="user-email">{user.email}</span> : null}
        </label>
      </header>

      {error ? (
        <p className="error-banner" role="alert">
          {error}
        </p>
      ) : null}

      {blocked ? (
        <section className="panel blocked">
          <h2>Planner access denied</h2>
          <p>
            Admissions advisors cannot create or manage campaigns through the UI
            or API. Switch to a marketing user (parship@example.edu) to continue.
          </p>
        </section>
      ) : (
        <div className="workspace">
          <div className="main-col">
          <Stepper plan={selectedPlan} />

          <section className="panel">
            <h2>New brief</h2>
            <form className="form-grid" onSubmit={onCreate}>
              <label>
                Event type
                <select
                  className="field"
                  value={brief.eventType}
                  onChange={(e) =>
                    setBrief({ ...brief, eventType: e.target.value })
                  }
                >
                  <option value="webinar">Webinar</option>
                  <option value="open-house">Open house</option>
                  <option value="info-session">Info session</option>
                </select>
              </label>
              <label>
                Program
                <input
                  value={brief.program}
                  onChange={(e) =>
                    setBrief({ ...brief, program: e.target.value })
                  }
                  required
                />
              </label>
              <label className="span-2">
                Title
                <input
                  value={brief.title}
                  onChange={(e) =>
                    setBrief({ ...brief, title: e.target.value })
                  }
                  required
                />
              </label>
              <label>
                Date and time
                <input
                  type="datetime-local"
                  value={brief.datetime}
                  onChange={(e) =>
                    setBrief({ ...brief, datetime: e.target.value })
                  }
                  required
                />
              </label>
              <label>
                Audience
                <input
                  value={brief.audience}
                  onChange={(e) =>
                    setBrief({ ...brief, audience: e.target.value })
                  }
                  required
                />
              </label>
              <label>
                Registration goal
                <input
                  type="number"
                  min={0}
                  value={brief.registrationGoal}
                  onChange={(e) =>
                    setBrief({
                      ...brief,
                      registrationGoal: Number(e.target.value),
                    })
                  }
                  required
                />
              </label>
              <label>
                Paid budget (INR)
                <input
                  type="number"
                  min={0}
                  value={brief.paidBudget}
                  onChange={(e) =>
                    setBrief({ ...brief, paidBudget: Number(e.target.value) })
                  }
                  required
                />
              </label>
              <div className="span-2">
                <button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Create draft plan"}
                </button>
              </div>
            </form>
          </section>

          {selectedPlan && selectedPlan.options?.length > 0 ? (
            <Recommendations
              plan={selectedPlan}
              approving={approving}
              onApprove={() => void approvePlan()}
              onToggle={(optionId, selected) => {
                onSelectedLocal(optionId, selected);
                void patchOption(optionId, { selected });
              }}
              onBudget={(optionId, budget) => {
                if (!Number.isFinite(budget) || budget < 0) return;
                onBudgetLocal(optionId, budget);
                window.clearTimeout(budgetTimers.current[optionId]);
                budgetTimers.current[optionId] = window.setTimeout(() => {
                  void patchOption(optionId, { budget });
                }, 400);
              }}
            />
          ) : null}

          {selectedPlan &&
          (selectedPlan.status === "plan_approved" ||
            (selectedPlan.assets?.length ?? 0) > 0) ? (
            <Drafts
              plan={selectedPlan}
              generating={generating}
              busyAssetId={busyAssetId}
              onGenerate={() => void generateDrafts()}
              onSave={(assetId, content) => void saveAsset(assetId, content)}
              onRegenerate={(assetId) => void regenerateAsset(assetId)}
              onApprove={(assetId) => void approveAsset(assetId)}
            />
          ) : null}

          {selectedPlan && (selectedPlan.assets?.length ?? 0) > 0 ? (
            <Launch
              plan={selectedPlan}
              launching={launching}
              confirming={confirmingLaunch}
              onAskConfirm={() => setConfirmingLaunch(true)}
              onCancel={() => setConfirmingLaunch(false)}
              onLaunch={() => void launchPlan()}
            />
          ) : null}

          {selectedPlan ? <AuditLog events={audit} /> : null}

          <section className="panel">
            <h2>Plans</h2>
            {plans.length === 0 ? (
              <p className="empty">No plans yet. Create a brief to persist one.</p>
            ) : (
              <ul className="plan-list">
                {plans.map((plan) => (
                  <li key={plan.id} className="plan-row">
                    <button
                      type="button"
                      className={
                        plan.id === selectedPlanId
                          ? "plan-link current-plan"
                          : "plan-link"
                      }
                      onClick={() => void openPlan(plan.id)}
                    >
                      <strong>{plan.brief.title}</strong>
                      <span className="status">{plan.status}</span>
                      <div>
                        {plan.brief.program} · {plan.brief.eventType} ·{" "}
                        {formatInr(plan.brief.paidBudget)}
                      </div>
                    </button>
                    <button
                      type="button"
                      className="button-secondary plan-delete"
                      disabled={deletingPlanId === plan.id}
                      onClick={() => void deletePlan(plan.id, plan.brief.title)}
                    >
                      {deletingPlanId === plan.id ? "Deleting…" : "Delete"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          </div>

          <ChatPanel
            plan={selectedPlan}
            busy={saving || approving || generating || launching || Boolean(busyAssetId)}
            onCreate={createPlan}
            onApprovePlan={async () => {
              await approvePlan();
            }}
            onGenerate={async () => {
              await generateDrafts();
            }}
            onApproveAssets={approveAllAssets}
            onLaunch={launchPlan}
          />
        </div>
      )}
    </div>
  );
}

export default App;
