import { randomUUID } from "crypto";
import { Router } from "express";
import { appendAudit, touchPlan } from "../audit";
import { mutateDb, readDb } from "../store";
import type { Brief, CampaignPlan } from "../types";

export const plansRouter = Router();

function parseBrief(body: unknown): Brief | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const eventType = String(b.eventType ?? "").trim();
  const program = String(b.program ?? "").trim();
  const title = String(b.title ?? "").trim();
  const datetime = String(b.datetime ?? "").trim();
  const audience = String(b.audience ?? "").trim();
  const registrationGoal = Number(b.registrationGoal);
  const paidBudget = Number(b.paidBudget);

  if (!eventType || !program || !title || !datetime || !audience) return null;
  if (!Number.isFinite(registrationGoal) || registrationGoal < 0) return null;
  if (!Number.isFinite(paidBudget) || paidBudget < 0) return null;

  return {
    eventType,
    program,
    title,
    datetime,
    audience,
    registrationGoal,
    paidBudget,
  };
}

plansRouter.get("/", (_req, res) => {
  const db = readDb();
  res.json({ plans: db.plans });
});

plansRouter.get("/:id", (req, res) => {
  const db = readDb();
  const plan = db.plans.find((p) => p.id === req.params.id);
  if (!plan) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }
  res.json({ plan });
});

plansRouter.post("/", (req, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const brief = parseBrief(req.body);
  if (!brief) {
    res.status(400).json({ error: "Invalid brief" });
    return;
  }

  const now = new Date().toISOString();
  const plan: CampaignPlan = {
    id: randomUUID(),
    status: "draft",
    createdBy: user.id,
    createdAt: now,
    updatedAt: now,
    brief,
    options: [],
    assets: [],
  };

  mutateDb((db) => {
    db.plans.push(plan);
    appendAudit(db, user, "plan_created", plan.id);
    touchPlan(plan);
  });

  res.status(201).json({ plan });
});
