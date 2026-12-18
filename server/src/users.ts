import type { User } from "./types";

export const SEED_USERS: User[] = [
  {
    id: "user-maya",
    email: "parship@example.edu",
    name: "Parship Chowdhury",
    role: "marketing",
  },
  {
    id: "user-alex",
    email: "alex@example.edu",
    name: "Alex Rivera",
    role: "admissions",
  },
];

export function findUser(id: string): User | undefined {
  return SEED_USERS.find((user) => user.id === id);
}
