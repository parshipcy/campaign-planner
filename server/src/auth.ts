import type { NextFunction, Request, Response } from "express";
import { findUser } from "./users";

export function requireUser(req: Request, res: Response, next: NextFunction): void {
  const userId = req.header("x-user-id");
  if (!userId) {
    res.status(401).json({ error: "Missing x-user-id header" });
    return;
  }

  const user = findUser(userId);
  if (!user) {
    res.status(401).json({ error: "Unknown user" });
    return;
  }

  req.user = user;
  next();
}

export function requireMarketing(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  if (req.user.role !== "marketing") {
    res.status(403).json({
      error: "Admissions advisors cannot use the campaign planner",
    });
    return;
  }
  next();
}
