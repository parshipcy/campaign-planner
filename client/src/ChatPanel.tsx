import { useState, type FormEvent } from "react";
import { formatInr } from "./estimates";
import { parseChatIntent } from "./chatParse";
import type { Brief, CampaignPlan } from "./types";

interface ChatMessage {
  id: number;
  from: "you" | "planner";
  text: string;
}

type Pending =
  | { kind: "create"; brief: Brief }
  | { kind: "approve_plan" }
  | { kind: "approve_assets" }
  | { kind: "launch" };

const HELP = "Try: plan a webinar, approve plan, generate drafts, or launch.";

function briefSummary(brief: Brief): string {
  return `${brief.title} · ${brief.program} ${brief.eventType} · ${brief.audience} · goal ${brief.registrationGoal} · ${formatInr(brief.paidBudget)}`;
}

let nextId = 1;

export function ChatPanel({
  plan,
  busy,
  onCreate,
  onApprovePlan,
  onGenerate,
  onApproveAssets,
  onLaunch,
}: {
  plan: CampaignPlan | null;
  busy: boolean;
  onCreate: (brief: Brief) => Promise<void>;
  onApprovePlan: () => Promise<void>;
  onGenerate: () => Promise<void>;
  onApproveAssets: () => Promise<void>;
  onLaunch: () => Promise<void>;
}) {
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  function add(from: ChatMessage["from"], text: string) {
    setMessages((current) => [...current, { id: nextId++, from, text }]);
  }

  async function runPending(next: Pending) {
    try {
      if (next.kind === "create") await onCreate(next.brief);
      if (next.kind === "approve_plan") await onApprovePlan();
      if (next.kind === "approve_assets") await onApproveAssets();
      if (next.kind === "launch") await onLaunch();
      add("planner", "Done. The form and audit below stay in sync.");
    } catch (err) {
      add("planner", err instanceof Error ? err.message : "That request failed.");
    } finally {
      setPending(null);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    add("you", text);
    setPending(null);

    const intent = parseChatIntent(text);
    switch (intent.type) {
      case "help":
        add("planner", HELP);
        return;
      case "create":
        setPending({ kind: "create", brief: intent.brief });
        add(
          "planner",
          `Create this plan?\n${briefSummary(intent.brief)}\nDate is set one week from now if you did not specify one.`,
        );
        return;
      case "approve_plan":
        if (!plan) {
          add("planner", "Select or create a plan first.");
          return;
        }
        setPending({ kind: "approve_plan" });
        add("planner", `Approve “${plan.brief.title}”? This cannot be undone.`);
        return;
      case "generate":
        if (!plan) {
          add("planner", "Select or create a plan first.");
          return;
        }
        try {
          await onGenerate();
          add("planner", "Drafts generated.");
        } catch (err) {
          add(
            "planner",
            err instanceof Error ? err.message : "Could not generate drafts.",
          );
        }
        return;
      case "approve_assets":
        if (!plan) {
          add("planner", "Select or create a plan first.");
          return;
        }
        setPending({ kind: "approve_assets" });
        add("planner", "Approve every draft asset that currently passes checks?");
        return;
      case "launch":
        if (!plan) {
          add("planner", "Select or create a plan first.");
          return;
        }
        setPending({ kind: "launch" });
        add(
          "planner",
          `Launch “${plan.brief.title}”? This writes a live snapshot and cannot be reversed.`,
        );
        return;
      default:
        add(
          "planner",
          "I did not understand that. Type help, or describe a webinar / open house / info session to create a plan.",
        );
    }
  }

  return (
    <section className="panel chat-panel">
      <h2>Chat</h2>
      <div className="chat-log" role="log" aria-live="polite">
        {messages.length === 0 ? (
          <p className="chat-empty">
            Plan an MBA webinar for working professionals, goal 80, budget
            50000
            {"\n"}
            Then: approve plan · generate drafts · approve all assets · launch
          </p>
        ) : (
          messages.map((message) => (
            <p key={message.id} className={`chat-line ${message.from}`}>
              <strong>{message.from === "you" ? "You" : "Planner"}</strong>
              {message.text}
            </p>
          ))
        )}
      </div>
      {pending ? (
        <div className="chat-confirm">
          <button
            type="button"
            disabled={busy}
            onClick={() => void runPending(pending)}
          >
            Confirm
          </button>
          <button
            type="button"
            className="button-secondary"
            disabled={busy}
            onClick={() => {
              setPending(null);
              add("planner", "Cancelled.");
            }}
          >
            Cancel
          </button>
        </div>
      ) : null}
      <form className="chat-form" onSubmit={(event) => void onSubmit(event)}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={busy}
          aria-label="Chat message"
        />
        <button type="submit" disabled={busy || !input.trim()}>
          Send
        </button>
      </form>
    </section>
  );
}
