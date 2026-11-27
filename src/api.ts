import type { Dashboard, LoadInput, MapResponse, Pallet, Role, Shuttle, Summary, User } from "./types";

export const API_BASE = __API_BASE_URL__.replace(/\/+$/, "");

const TOKEN_KEY = "wms_token";

// Token lives in localStorage (survives reloads). Every access is guarded: storage can throw.
export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return memoryToken;
  }
}
let memoryToken: string | null = null;
export function setToken(token: string | null) {
  memoryToken = token;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable: memory fallback above */
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  fieldErrors: Record<string, string[]>;
  constructor(message: string, status: number, code: string, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Token ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Cannot reach the server. Check your connection and try again.", 0, "network");
  }

  if (res.status === 204) return undefined as T;

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON body (e.g. proxy error page while a free host wakes up) */
  }

  if (!res.ok) {
    if (res.status === 401 && token && path !== "/api/auth/login/") onUnauthorized?.();
    const message =
      data?.detail ||
      (res.status >= 500 ? "The server had a problem. Please try again in a moment." : `Request failed (${res.status}).`);
    throw new ApiError(message, res.status, data?.code || "error", data?.errors || {});
  }
  return data as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>("/api/auth/login/", "POST", { username, password }),
  logout: () => request<void>("/api/auth/logout/", "POST"),
  me: () => request<User>("/api/auth/me/"),
  map: () => request<MapResponse>("/api/map/"),
  shuttle: () => request<Shuttle>("/api/shuttle/"),
  dashboard: () => request<Dashboard>("/api/dashboard/"),
  load: (input: LoadInput) =>
    request<{ pallet: Pallet; summary: Summary }>("/api/pallets/load/", "POST", input),
  unload: (code: string) =>
    request<{ pallet: Pallet; summary: Summary }>(`/api/locations/${encodeURIComponent(code)}/unload/`, "POST"),
  users: () => request<User[]>("/api/users/"),
  createUser: (input: { username: string; password: string; role: Role }) =>
    request<User>("/api/users/", "POST", input),
  updateUser: (id: number, input: { role?: Role; is_active?: boolean }) =>
    request<User>(`/api/users/${id}/`, "PATCH", input),
  removeUser: (id: number) => request<User>(`/api/users/${id}/`, "DELETE"),
  setPassword: (id: number, password: string) =>
    request<void>(`/api/users/${id}/set-password/`, "POST", { password }),
};
