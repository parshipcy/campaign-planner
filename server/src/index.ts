import cors from "cors";
import express from "express";
import { requireMarketing, requireUser } from "./auth";
import { plansRouter } from "./routes/plans";
import { SEED_USERS } from "./users";

const app = express();
const port = Number(process.env.PORT ?? 3001);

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

app.listen(port, () => {
  console.log(`server is running on port ${port}`);
});
