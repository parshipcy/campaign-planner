import fs from "fs";
import path from "path";
import type { Database } from "./types";
import { SEED_USERS } from "./users";

const DATA_DIR = path.join(__dirname, "..", "data");

function dbPath(): string {
  return process.env.CAMPAIGN_PLANNER_DB ?? path.join(DATA_DIR, "db.json");
}

function emptyDb(): Database {
  return { users: SEED_USERS, plans: [], audit: [] };
}

function ensureDbFile(): void {
  const file = dbPath();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(emptyDb(), null, 2));
  }
}

export function readDb(): Database {
  ensureDbFile();
  const parsed = JSON.parse(fs.readFileSync(dbPath(), "utf8")) as Database;
  return {
    users: SEED_USERS,
    plans: parsed.plans ?? [],
    audit: parsed.audit ?? [],
  };
}

export function writeDb(db: Database): void {
  ensureDbFile();
  const toSave: Database = {
    users: SEED_USERS,
    plans: db.plans,
    audit: db.audit,
  };
  fs.writeFileSync(dbPath(), JSON.stringify(toSave, null, 2));
}

let writeChain: Promise<unknown> = Promise.resolve();

export function mutateDb<T>(fn: (db: Database) => T): Promise<T> {
  const run = writeChain.then(() => {
    const db = readDb();
    const result = fn(db);
    writeDb(db);
    return result;
  });
  writeChain = run.catch(() => undefined);
  return run;
}
