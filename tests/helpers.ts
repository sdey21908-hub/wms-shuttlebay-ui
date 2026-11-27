import { expect, request, type APIRequestContext, type Page } from "@playwright/test";

export const API_URL = (process.env.API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

export type RoleName = "admin" | "auditor" | "technician";

/** Credentials come from the same EVAL_* variables the API seed reads. Never hard-coded. */
export function creds(role: RoleName): { username: string; password: string } {
  const prefix = `EVAL_${role.toUpperCase()}`;
  const password = process.env[`${prefix}_PASSWORD`];
  if (!password) throw new Error(`${prefix}_PASSWORD is not set; export the EVAL_* variables used to seed the API.`);
  return { username: process.env[`${prefix}_USERNAME`] || `demo_${role}`, password };
}

/** The slice of APIResponse the tests use, with a loosely typed JSON body. */
export interface ApiResponse {
  status(): number;
  ok(): boolean;
  json(): Promise<any>;
}

export interface Api {
  ctx: APIRequestContext;
  token: string;
  get: (path: string) => Promise<ApiResponse>;
  post: (path: string, data?: unknown) => Promise<ApiResponse>;
}

/** Authenticated API client for direct data preparation / cross-checking. */
export async function apiAs(role: RoleName): Promise<Api> {
  const anon = await request.newContext({ baseURL: API_URL });
  const res = await anon.post("/api/auth/login/", { data: creds(role) });
  expect(res.ok(), `API login as ${role} failed (${res.status()})`).toBeTruthy();
  const { token } = await res.json();
  await anon.dispose();
  const ctx = await request.newContext({ baseURL: API_URL, extraHTTPHeaders: { Authorization: `Token ${token}` } });
  return { ctx, token, get: (p) => ctx.get(p), post: (p, data) => ctx.post(p, data === undefined ? {} : { data }) };
}

export async function uiLogin(page: Page, role: RoleName) {
  const { username, password } = creds(role);
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("current-user")).toHaveText(username);
}

let counter = 0;
/** Unique, API-valid identifiers; the E2E prefix lets cleanup find only what the tests created. */
export function uniquePallet() {
  const id = `${Date.now().toString(36)}${(counter++).toString(36)}`.toUpperCase();
  return { pallet_number: `E2E-${id}`, barcode: `E2EBAR${id}`, product_name: `Test widgets ${id}`, quantity: 42 };
}

/** Free storage cells, last-first so tests stay away from the seeded pallets at the top of the grid. */
export async function freeCells(api: Api): Promise<string[]> {
  const map = await (await api.get("/api/map/")).json();
  return map.locations.filter((c: { status: string }) => c.status === "free").map((c: { code: string }) => c.code).reverse();
}

export async function counts(page: Page) {
  const read = async (id: string) => Number(((await page.getByTestId(id).textContent()) ?? "").replace(/\D/g, ""));
  return { occupied: await read("count-occupied"), free: await read("count-free") };
}

/** Remove everything the tests loaded (they all contain "E2E"), so reruns start clean. */
export async function cleanupE2EPallets() {
  const api = await apiAs("technician");
  const pallets = await (await api.get("/api/pallets/?status=active&q=E2E")).json();
  for (const p of pallets) await api.post(`/api/locations/${p.location}/unload/`);
  await api.ctx.dispose();
}
