import type { Message, SystemInfo } from "@scheduler/shared";

const BASE = import.meta.env.VITE_API_URL ?? "";

export interface FieldErrors {
  recipient?: string[];
  body?: string[];
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: FieldErrors = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    headers: { "content-type": "application/json" },
    ...init,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const fieldErrors = payload?.issues?.fieldErrors ?? {};
    throw new ApiError(payload?.error ?? "Request failed", response.status, fieldErrors);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const api = {
  streamUrl: () => `${BASE}/api/stream`,

  getSystem: () => request<SystemInfo>("/api/system"),

  createMessage: (recipient: string, body: string) =>
    request<Message>("/api/messages", {
      method: "POST",
      body: JSON.stringify({ recipient, body }),
    }),

  cancelMessage: (id: string) =>
    request<void>(`/api/messages/${id}`, { method: "DELETE" }),

  sendNext: () =>
    request<{ dispatched: boolean }>("/api/scheduler/send-next", { method: "POST" }),
};
