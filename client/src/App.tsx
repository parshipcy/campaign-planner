import { useEffect, useState, type SubmitEvent } from "react";
import { api, ApiError, getStoredUserId, setStoredUserId } from "./api";
import type { Brief, CampaignPlan, User } from "./types";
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
  const [brief, setBrief] = useState<Brief>(emptyBrief);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [saving, setSaving] = useState(false);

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
        return;
      }
      const data = await api<{ plans: CampaignPlan[] }>("/api/plans");
      setPlans(data.plans);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setBlocked(true);
        setPlans([]);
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

  async function onCreate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const data = await api<{ plan: CampaignPlan }>("/api/plans", {
        method: "POST",
        body: JSON.stringify(brief),
      });
      setPlans((current) => [data.plan, ...current]);
      setBrief({ ...emptyBrief, title: "" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setBlocked(true);
      }
      setError(err instanceof Error ? err.message : "Could not create plan");
    } finally {
      setSaving(false);
    }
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
        </label>
      </header>

      {error ? <p className="error">{error}</p> : null}

      {blocked ? (
        <section className="panel blocked">
          <h2>Planner access denied</h2>
          <p>
            Admissions advisors cannot create or manage campaigns. Switch to a
            marketing user to continue.
          </p>
        </section>
      ) : (
        <>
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
                Paid budget (USD)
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

          <section className="panel">
            <h2>Plans</h2>
            {plans.length === 0 ? (
              <p className="empty">No plans yet. Create a brief to persist one.</p>
            ) : (
              <ul className="plan-list">
                {plans.map((plan) => (
                  <li key={plan.id}>
                    <strong>{plan.brief.title}</strong>
                    <span className="status">{plan.status}</span>
                    <div>
                      {plan.brief.program} · {plan.brief.eventType} · $
                      {plan.brief.paidBudget}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default App;
