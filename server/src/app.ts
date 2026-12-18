import cors from "cors";
import express, { type Express } from "express";
import { requireMarketing, requireUser } from "./auth";
import { plansRouter } from "./routes/plans";
import { SEED_USERS } from "./users";

export function createApp(): Express {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "campaign-planner" });
  });

  app.get("/api/users", (_req, res) => {
    res.json({ users: SEED_USERS });
  });

  app.get("/api/me", requireUser, (req, res) => {
    res.json({ user: req.user });
  });

  app.use("/api/plans", requireUser, requireMarketing, plansRouter);
  return app;
}
