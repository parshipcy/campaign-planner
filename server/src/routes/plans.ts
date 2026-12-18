import { randomUUID } from "crypto";
import { Router } from "express";
import { appendAudit, listPlanAudit, touchPlan } from "../audit";
import {
  buildLiveSnapshot,
  launchError,
  refreshDraftStatus,
  validateAsset,
} from "../checks";
import {
  applyOptionSelection,
  assetMutationError,
  draftGenerationError,
  planApprovalError,
} from "../gates";
import { buildDraftAssets, regenerateAssetContent } from "../generator";
import { generateRecommendations } from "../recommend";
import { mutateDb, readDb } from "../store";
import type { AssetContent, Brief, CampaignPlan, ChannelOption } from "../types";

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
  const plans = [...db.plans].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  res.json({ plans });
});

plansRouter.get("/:id/audit", (req, res) => {
  const db = readDb();
  const plan = db.plans.find((p) => p.id === req.params.id);
  if (!plan) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }
  res.json({ events: listPlanAudit(db, plan.id) });
});

plansRouter.get("/:id", async (req, res) => {
  const existing = readDb().plans.find((p) => p.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }

  if (existing.status === "draft" && existing.options.length === 0) {
    const plan = await mutateDb((db) => {
      const found = db.plans.find((p) => p.id === req.params.id);
      if (!found) return null;
      found.options = generateRecommendations(found.brief);
      touchPlan(found);
      return found;
    });
    if (!plan) {
      res.status(404).json({ error: "Plan not found" });
      return;
    }
    res.json({ plan });
    return;
  }

  res.json({ plan: existing });
});

plansRouter.delete("/:id", async (req, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const result = await mutateDb((db) => {
    const index = db.plans.findIndex((p) => p.id === req.params.id);
    if (index < 0) return { status: 404 as const, error: "Plan not found" };
    const plan = db.plans[index];
    if (!plan) return { status: 404 as const, error: "Plan not found" };
    appendAudit(db, user, "plan_deleted", plan.id);
    db.plans.splice(index, 1);
    return { status: 200 as const };
  });

  if (result.status !== 200) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(204).send();
});

plansRouter.post("/", async (req, res) => {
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
    options: generateRecommendations(brief),
    assets: [],
  };

  await mutateDb((db) => {
    db.plans.push(plan);
    appendAudit(db, user, "plan_created", plan.id);
    touchPlan(plan);
  });

  res.status(201).json({ plan });
});

plansRouter.patch("/:id/options/:optionId", async (req, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const patch = parseOptionPatch(req.body);
  if (!patch) {
    res.status(400).json({ error: "Invalid option update" });
    return;
  }

  const result = await mutateDb((db) => {
    const plan = db.plans.find((p) => p.id === req.params.id);
    if (!plan) return { status: 404 as const, error: "Plan not found" };
    if (plan.status !== "draft") {
      return { status: 409 as const, error: "Plan is locked after approval" };
    }

    const option = plan.options.find((item) => item.id === req.params.optionId);
    if (!option) return { status: 404 as const, error: "Option not found" };

    if (patch.budget !== undefined) option.budget = patch.budget;
    if (patch.selected !== undefined) option.selected = patch.selected;
    appendAudit(db, user, "option_updated", plan.id);
    touchPlan(plan);
    return { status: 200 as const, plan };
  });

  if (result.status !== 200) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ plan: result.plan });
});

plansRouter.post("/:id/approve-plan", async (req, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const parsed = parseApproveBody(req.body);
  if (parsed === "invalid") {
    res.status(400).json({ error: "Invalid approval payload" });
    return;
  }

  const result = await mutateDb((db) => {
    const plan = db.plans.find((p) => p.id === req.params.id);
    if (!plan) return { status: 404 as const, error: "Plan not found" };
    if (plan.status !== "draft") {
      return {
        status: 409 as const,
        error: "Plan can only be approved from draft",
      };
    }

    if (parsed.optionIds) {
      const selectionError = applyOptionSelection(
        plan,
        parsed.optionIds,
        parsed.budgets,
      );
      if (selectionError) {
        return { status: 400 as const, error: selectionError };
      }
    }

    const error = planApprovalError(plan);
    if (error) {
      return { status: 400 as const, error };
    }

    plan.status = "plan_approved";
    appendAudit(db, user, "plan_approved", plan.id);
    touchPlan(plan);
    return { status: 200 as const, plan };
  });

  if (result.status !== 200) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ plan: result.plan });
});

plansRouter.post("/:id/generate-drafts", async (req, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const result = await mutateDb((db) => {
    const plan = db.plans.find((p) => p.id === req.params.id);
    if (!plan) return { status: 404 as const, error: "Plan not found" };
    const error = draftGenerationError(plan);
    if (error) {
      const status = plan.status === "draft" ? (400 as const) : (409 as const);
      return { status, error };
    }
    plan.assets = buildDraftAssets(plan);
    plan.status = "assets_drafted";
    appendAudit(db, user, "drafts_generated", plan.id);
    touchPlan(plan);
    return { status: 200 as const, plan };
  });

  if (result.status !== 200) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ plan: result.plan });
});

plansRouter.patch("/:id/assets/:assetId", async (req, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const content = parseAssetContent(req.body);
  if (!content) {
    res.status(400).json({ error: "Invalid asset content" });
    return;
  }

  const result = await mutateDb((db) => {
    const plan = db.plans.find((p) => p.id === req.params.id);
    if (!plan) return { status: 404 as const, error: "Plan not found" };
    const locked = assetMutationError(plan);
    if (locked) return { status: 409 as const, error: locked };
    const asset = plan.assets.find((item) => item.id === req.params.assetId);
    if (!asset) return { status: 404 as const, error: "Asset not found" };

    asset.content = { ...asset.content, ...content };
    asset.approved = false;
    refreshDraftStatus(plan);
    appendAudit(db, user, "asset_edited", plan.id, asset.id);
    touchPlan(plan);
    return { status: 200 as const, plan };
  });

  if (result.status !== 200) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ plan: result.plan });
});

plansRouter.post("/:id/assets/:assetId/regenerate", async (req, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const result = await mutateDb((db) => {
    const plan = db.plans.find((p) => p.id === req.params.id);
    if (!plan) return { status: 404 as const, error: "Plan not found" };
    const locked = assetMutationError(plan);
    if (locked) return { status: 409 as const, error: locked };
    const asset = plan.assets.find((item) => item.id === req.params.assetId);
    if (!asset) return { status: 404 as const, error: "Asset not found" };

    asset.content = regenerateAssetContent(asset, plan.brief);
    asset.approved = false;
    refreshDraftStatus(plan);
    appendAudit(db, user, "asset_regenerated", plan.id, asset.id);
    touchPlan(plan);
    return { status: 200 as const, plan };
  });

  if (result.status !== 200) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ plan: result.plan });
});

plansRouter.post("/:id/assets/:assetId/approve", async (req, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const result = await mutateDb((db) => {
    const plan = db.plans.find((p) => p.id === req.params.id);
    if (!plan) return { status: 404 as const, error: "Plan not found" };
    const locked = assetMutationError(plan);
    if (locked) return { status: 409 as const, error: locked };
    const asset = plan.assets.find((item) => item.id === req.params.assetId);
    if (!asset) return { status: 404 as const, error: "Asset not found" };

    const errors = validateAsset(asset);
    if (errors.length > 0) {
      return {
        status: 400 as const,
        error: "Asset failed compliance checks",
        errors,
      };
    }

    asset.approved = true;
    refreshDraftStatus(plan);
    appendAudit(db, user, "asset_approved", plan.id, asset.id);
    touchPlan(plan);
    return { status: 200 as const, plan };
  });

  if (result.status !== 200) {
    res.status(result.status).json({
      error: result.error,
      ...("errors" in result ? { errors: result.errors } : {}),
    });
    return;
  }
  res.json({ plan: result.plan });
});

plansRouter.post("/:id/launch", async (req, res) => {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const confirm = Boolean(
    req.body &&
      typeof req.body === "object" &&
      "confirm" in req.body &&
      (req.body as { confirm: unknown }).confirm === true,
  );

  const result = await mutateDb((db) => {
    const plan = db.plans.find((p) => p.id === req.params.id);
    if (!plan) return { status: 404 as const, error: "Plan not found" };
    const error = launchError(plan, confirm);
    if (error) {
      const status =
        plan.status === "launched" ? (409 as const) : (400 as const);
      return { status, error };
    }

    plan.status = "launched";
    plan.launchedAt = new Date().toISOString();
    plan.live = buildLiveSnapshot(plan);
    appendAudit(db, user, "launched", plan.id);
    touchPlan(plan);
    return { status: 200 as const, plan };
  });

  if (result.status !== 200) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ plan: result.plan });
});

function parseAssetContent(body: unknown): Partial<AssetContent> | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as Record<string, unknown>;
  const content: Partial<AssetContent> = {};
  if ("headline" in raw) {
    if (typeof raw.headline !== "string") return null;
    content.headline = raw.headline;
  }
  if ("description" in raw) {
    if (typeof raw.description !== "string") return null;
    content.description = raw.description;
  }
  if ("body" in raw) {
    if (typeof raw.body !== "string") return null;
    content.body = raw.body;
  }
  if (
    content.headline === undefined &&
    content.description === undefined &&
    content.body === undefined
  ) {
    return null;
  }
  return content;
}

function parseApproveBody(
  body: unknown,
):
  | { optionIds: string[] | null; budgets?: Record<string, number> }
  | "invalid" {
  if (!body || typeof body !== "object") {
    return { optionIds: null };
  }
  const raw = body as Record<string, unknown>;
  let optionIds: string[] | null = null;
  if ("optionIds" in raw) {
    const ids = raw.optionIds;
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) {
      return "invalid";
    }
    optionIds = ids;
  }
  if (!("budgets" in raw)) {
    return { optionIds };
  }
  if (!raw.budgets || typeof raw.budgets !== "object") return "invalid";
  const budgets: Record<string, number> = {};
  for (const [id, amount] of Object.entries(
    raw.budgets as Record<string, unknown>,
  )) {
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) return "invalid";
    budgets[id] = value;
  }
  return { optionIds, budgets };
}

function parseOptionPatch(
  body: unknown,
): Partial<Pick<ChannelOption, "budget" | "selected">> | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const patch: Partial<Pick<ChannelOption, "budget" | "selected">> = {};

  if ("budget" in b) {
    const budget = Number(b.budget);
    if (!Number.isFinite(budget) || budget < 0) return null;
    patch.budget = budget;
  }
  if ("selected" in b) {
    if (typeof b.selected !== "boolean") return null;
    patch.selected = b.selected;
  }
  if (patch.budget === undefined && patch.selected === undefined) return null;
  return patch;
}
