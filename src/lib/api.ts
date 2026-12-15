const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

export function getToken(): string | null {
  return localStorage.getItem("relayops_token");
}

export function setToken(token: string): void {
  localStorage.setItem("relayops_token", token);
}

export function clearToken(): void {
  localStorage.removeItem("relayops_token");
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || `Request failed with status ${res.status}`);
  }

  return data as T;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  role?: string;
  plan_tier: string;
}

export interface Endpoint {
  id: string;
  name: string;
  ingest_token: string;
  target_url: string;
  source_type: string;
  is_active: boolean;
  max_retries: number;
  signing_secret?: string;
}

export interface WebhookEvent {
  id: string;
  endpoint_id: string;
  external_event_id: string | null;
  event_type: string;
  status: "pending" | "queued" | "delivered" | "failed" | "dlq";
  attempts_count: number;
  received_at: string;
  delivered_at: string | null;
  payload?: Record<string, unknown>;
}
