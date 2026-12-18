const USER_KEY = "campaign-planner-user-id";
const API_BASE = String(import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export function getStoredUserId(): string {
  return localStorage.getItem(USER_KEY) ?? "user-maya";
}

export function setStoredUserId(id: string): void {
  localStorage.setItem(USER_KEY, id);
}

export class ApiError extends Error {
  status: number;
  errors: string[];

  constructor(message: string, status: number, errors: string[] = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-user-id": getStoredUserId(),
      ...options?.headers,
    },
  });

  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : response.statusText;
    const errors =
      typeof data === "object" &&
      data !== null &&
      "errors" in data &&
      Array.isArray(data.errors)
        ? data.errors.filter((item): item is string => typeof item === "string")
        : [];
    throw new ApiError(message, response.status, errors);
  }
  return data as T;
}
