import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import request from "supertest";
import { createApp } from "./app";
import { readDb, writeDb } from "./store";
import type { CampaignPlan } from "./types";

const MAYA = { "x-user-id": "user-maya" };
const ALEX = { "x-user-id": "user-alex" };

const brief = {
  eventType: "webinar",
  program: "MBA",
  title: "MBA Open House",
  datetime: "2026-03-01T18:00:00Z",
  audience: "working professionals",
  registrationGoal: 80,
  paidBudget: 50000,
};

const app = createApp();

function setTempDb(): string {
  const file = path.join(os.tmpdir(), `campaign-planner-${randomUUID()}.json`);
  process.env.CAMPAIGN_PLANNER_DB = file;
  return file;
}

async function createPlan(): Promise<CampaignPlan> {
  const res = await request(app).post("/api/plans").set(MAYA).send(brief);
  assert.equal(res.status, 201);
  return res.body.plan as CampaignPlan;
}

async function draftedPlan(): Promise<CampaignPlan> {
  const created = await createPlan();
  const approved = await request(app)
    .post(`/api/plans/${created.id}/approve-plan`)
    .set(MAYA)
    .send({});
  assert.equal(approved.status, 200);
  const drafts = await request(app)
    .post(`/api/plans/${created.id}/generate-drafts`)
    .set(MAYA)
    .send({});
  assert.equal(drafts.status, 200);
  return drafts.body.plan as CampaignPlan;
}

async function approveAllAssets(plan: CampaignPlan): Promise<CampaignPlan> {
  let latest = plan;
  for (const asset of plan.assets) {
    const res = await request(app)
      .post(`/api/plans/${plan.id}/assets/${asset.id}/approve`)
      .set(MAYA)
      .send({});
    assert.equal(res.status, 200);
    latest = res.body.plan as CampaignPlan;
  }
  return latest;
}

describe("campaign planner API", () => {
  let dbFile = "";

  beforeEach(() => {
    dbFile = setTempDb();
  });

  afterEach(() => {
    if (dbFile && fs.existsSync(dbFile)) {
      fs.unlinkSync(dbFile);
    }
  });

  it("returns 403 when an admissions advisor creates a plan", async () => {
    const res = await request(app).post("/api/plans").set(ALEX).send(brief);
    assert.equal(res.status, 403);
    assert.match(String(res.body.error), /admissions/i);
  });

  it("returns 403 when an admissions advisor launches", async () => {
    const plan = await createPlan();
    const res = await request(app)
      .post(`/api/plans/${plan.id}/launch`)
      .set(ALEX)
      .send({ confirm: true });
    assert.equal(res.status, 403);
  });

  it("rejects plan approval with zero selected campaigns", async () => {
    const plan = await createPlan();
    const res = await request(app)
      .post(`/api/plans/${plan.id}/approve-plan`)
      .set(MAYA)
      .send({ optionIds: [] });
    assert.equal(res.status, 400);
    assert.match(String(res.body.error), /at least one/i);
  });

  it("rejects draft generation before the plan is approved", async () => {
    const plan = await createPlan();
    const res = await request(app)
      .post(`/api/plans/${plan.id}/generate-drafts`)
      .set(MAYA)
      .send({});
    assert.equal(res.status, 400);
    assert.match(String(res.body.error), /approve the plan/i);
  });

  it("rejects approving a Google ad with a 31-character headline", async () => {
    const plan = await draftedPlan();
    const google = plan.assets.find((asset) => asset.channel === "Google Search");
    assert.ok(google);
    const patch = await request(app)
      .patch(`/api/plans/${plan.id}/assets/${google.id}`)
      .set(MAYA)
      .send({ headline: "1234567890123456789012345678901" });
    assert.equal(patch.status, 200);
    const res = await request(app)
      .post(`/api/plans/${plan.id}/assets/${google.id}/approve`)
      .set(MAYA)
      .send({});
    assert.equal(res.status, 400);
    assert.ok(
      (res.body.errors as string[]).some((msg) => /headline/i.test(msg)),
    );
  });

  it("rejects copy that promises guaranteed admission", async () => {
    const plan = await draftedPlan();
    const asset = plan.assets[0];
    assert.ok(asset);
    const patch = await request(app)
      .patch(`/api/plans/${plan.id}/assets/${asset.id}`)
      .set(MAYA)
      .send({ headline: "Guaranteed admission this fall" });
    assert.equal(patch.status, 200);
    const res = await request(app)
      .post(`/api/plans/${plan.id}/assets/${asset.id}/approve`)
      .set(MAYA)
      .send({});
    assert.equal(res.status, 400);
    assert.ok(
      (res.body.errors as string[]).some((msg) => /promise/i.test(msg)),
    );
  });

  it("rejects approving a form that is missing email_consent", async () => {
    const plan = await draftedPlan();
    const form = plan.assets.find((asset) => asset.kind === "form");
    assert.ok(form);
    const db = readDb();
    const stored = db.plans.find((item) => item.id === plan.id);
    assert.ok(stored);
    const storedForm = stored.assets.find((asset) => asset.id === form.id);
    assert.ok(storedForm);
    storedForm.content.fields = storedForm.content.fields.filter(
      (field) => field.name !== "email_consent",
    );
    writeDb(db);

    const res = await request(app)
      .post(`/api/plans/${plan.id}/assets/${form.id}/approve`)
      .set(MAYA)
      .send({});
    assert.equal(res.status, 400);
    assert.ok(
      (res.body.errors as string[]).some((msg) => /consent/i.test(msg)),
    );
  });

  it("rejects launch when any asset is still unapproved", async () => {
    const plan = await draftedPlan();
    const res = await request(app)
      .post(`/api/plans/${plan.id}/launch`)
      .set(MAYA)
      .send({ confirm: true });
    assert.equal(res.status, 400);
    assert.match(String(res.body.error), /approved/i);
  });

  it("rejects launch without confirm: true", async () => {
    const plan = await approveAllAssets(await draftedPlan());
    const res = await request(app)
      .post(`/api/plans/${plan.id}/launch`)
      .set(MAYA)
      .send({});
    assert.equal(res.status, 400);
    assert.match(String(res.body.error), /confirm/i);
  });

  it("launches when every asset is approved and confirm is true", async () => {
    const plan = await approveAllAssets(await draftedPlan());
    const res = await request(app)
      .post(`/api/plans/${plan.id}/launch`)
      .set(MAYA)
      .send({ confirm: true });
    assert.equal(res.status, 200);
    const launched = res.body.plan as CampaignPlan;
    assert.equal(launched.status, "launched");
    assert.ok(launched.live && launched.live.length > 0);
  });
});
