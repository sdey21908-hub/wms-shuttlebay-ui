import { request } from "@playwright/test";
import { API_URL, creds, type RoleName } from "./helpers";

/** Fail fast with a clear message when the environment is not ready, instead of 20 timeouts. */
export default async function globalSetup() {
  for (const role of ["admin", "auditor", "technician"] as RoleName[]) creds(role);

  const ctx = await request.newContext();
  try {
    const res = await ctx.get(`${API_URL}/health/`, { timeout: 60_000 }); // allows a cold-starting free host
    if (!res.ok()) throw new Error(`API health check returned ${res.status()}`);
  } catch (e) {
    throw new Error(`API not reachable at ${API_URL} (set API_BASE_URL): ${(e as Error).message}`);
  } finally {
    await ctx.dispose();
  }
}
