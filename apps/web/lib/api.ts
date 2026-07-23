import type { ApiErrorResponse } from "@wegrowhq/types";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  accessToken?: string | null;
  orgId?: string | null;
}

function parseApiError(payload: ApiErrorResponse | null): {
  message: string;
  code?: string;
} {
  if (!payload?.message) {
    return { message: "Request failed" };
  }

  if (typeof payload.message === "string") {
    return { message: payload.message };
  }

  if (Array.isArray(payload.message)) {
    return { message: payload.message.join(", ") };
  }

  return {
    message: payload.message.message,
    code: payload.message.code,
  };
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (options.accessToken) {
    headers.set("Authorization", `Bearer ${options.accessToken}`);
  }

  if (options.orgId) {
    headers.set("X-Org-Id", options.orgId);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as
    | ApiErrorResponse
    | null;

  if (!response.ok) {
    const { message, code } = parseApiError(payload);
    throw new ApiError(message, response.status, code);
  }

  return payload as T;
}
