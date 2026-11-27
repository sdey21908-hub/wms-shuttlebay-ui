import { expect, test } from "@playwright/test";
import { apiAs, cleanupE2EPallets, counts, freeCells, uiLogin, uniquePallet } from "./helpers";

test.afterEach(async () => {
  await cleanupE2EPallets();
});

test.describe("technician stock operations (UI + API)", () => {
  test("loads a pallet, sees it on the map, then unloads it", async ({ page }) => {
    const api = await apiAs("technician");
    const target = (await freeCells(api))[0];
    const pallet = uniquePallet();

    await uiLogin(page, "technician");
    const before = await counts(page);

    // --- load ---
    await page.getByRole("button", { name: "Load pallet" }).click();
    const dialog = page.getByRole("dialog", { name: "Load pallet" });
    await dialog.getByLabel("Pallet number").fill(pallet.pallet_number);
    await dialog.getByLabel("Barcode").fill(pallet.barcode);
    await dialog.getByLabel("Item / product name").fill(pallet.product_name);
    await dialog.getByLabel("Quantity").fill(String(pallet.quantity));
    await dialog.getByLabel("Destination").selectOption(target);
    await dialog.getByRole("button", { name: "Load pallet" }).click();

    await expect(page.getByRole("status").filter({ hasText: `loaded to ${target}` })).toBeVisible();
    const cell = page.getByTestId(`cell-${target}`);
    await expect(cell).toHaveAttribute("data-status", "occupied");
    await expect(cell).toContainText("OCCUPIED"); // state is text, not only colour
    await expect(page.getByTestId("detail-pallet-number")).toHaveText(pallet.pallet_number);
    await expect(page.getByTestId("details-panel")).toContainText(pallet.product_name);
    await expect.poll(() => counts(page)).toEqual({ occupied: before.occupied + 1, free: before.free - 1 });

    // persisted by the API, not just browser state
    const stored = await (await api.get("/api/pallets/?status=active&q=" + pallet.pallet_number)).json();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ location: target, quantity: pallet.quantity, barcode: pallet.barcode });

    // --- unload ---
    await page.getByRole("button", { name: "Unload pallet" }).click();
    await page.getByRole("dialog", { name: `Unload ${target}` }).getByRole("button", { name: "Confirm unload" }).click();

    await expect(page.getByRole("status").filter({ hasText: "returned to A1" })).toBeVisible();
    await expect(cell).toHaveAttribute("data-status", "free");
    await expect(cell).toContainText("FREE");
    await expect.poll(() => counts(page)).toEqual(before);
    const after = await (await api.get("/api/pallets/?status=active&q=" + pallet.pallet_number)).json();
    expect(after).toHaveLength(0);
  });

  test("shows field errors for bad input and a server error for a duplicate barcode, changing nothing", async ({ page }) => {
    const api = await apiAs("technician");
    const [first, second] = await freeCells(api);
    const pallet = uniquePallet();
    expect((await api.post("/api/pallets/load/", { ...pallet, destination: first })).status()).toBe(201);

    await uiLogin(page, "technician");
    const before = await counts(page);

    await page.getByRole("button", { name: "Load pallet" }).click();
    const dialog = page.getByRole("dialog", { name: "Load pallet" });

    // client-side validation: empty submit, then an invalid quantity
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByText("Enter the pallet number.")).toBeVisible();
    await expect(dialog.getByText("Choose a free storage location.")).toBeVisible();
    await dialog.getByLabel("Quantity").fill("0");
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByText("Whole number of at least 1.")).toBeVisible();

    // server-side rule: barcode already in the warehouse
    const other = uniquePallet();
    await dialog.getByLabel("Pallet number").fill(other.pallet_number);
    await dialog.getByLabel("Barcode").fill(pallet.barcode);
    await dialog.getByLabel("Item / product name").fill("Duplicate attempt");
    await dialog.getByLabel("Quantity").fill("5");
    await dialog.getByLabel("Destination").selectOption(second);
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByRole("alert")).toContainText("barcode is already in the warehouse");
    await expect(dialog).toBeVisible(); // stays open so the user can correct it

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByTestId(`cell-${second}`)).toHaveAttribute("data-status", "free");
    await expect.poll(() => counts(page)).toEqual({ occupied: before.occupied, free: before.free });
  });

  test("backend rejects loading into A1, an occupied cell and unloading an empty cell", async () => {
    const api = await apiAs("technician");
    const [cell, empty] = await freeCells(api);
    const p = uniquePallet();
    expect((await api.post("/api/pallets/load/", { ...p, destination: cell })).status()).toBe(201);

    const q = uniquePallet();
    const toA1 = await api.post("/api/pallets/load/", { ...q, destination: "A1" });
    expect(toA1.status()).toBe(400);
    expect((await toA1.json()).code).toBe("transfer_point_reserved");

    const occupied = await api.post("/api/pallets/load/", { ...q, destination: cell });
    expect(occupied.status()).toBe(409);
    expect((await occupied.json()).code).toBe("location_occupied");

    const emptyUnload = await api.post(`/api/locations/${empty}/unload/`);
    expect(emptyUnload.status()).toBe(409);
    expect((await emptyUnload.json()).code).toBe("location_empty");

    const bad = await api.post("/api/pallets/load/", { ...q, destination: empty, quantity: -1 });
    expect(bad.status()).toBe(400);
  });
});

test.describe("role-based access", () => {
  test("auditor can inspect but has no stock or user controls (UI and API)", async ({ page }) => {
    await uiLogin(page, "auditor");
    await expect(page.getByRole("button", { name: "Load pallet" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();

    // select an occupied cell: details visible, no Unload
    await page.locator('[data-testid^="cell-"][data-status="occupied"]').first().click();
    await expect(page.getByTestId("detail-pallet-number")).toBeVisible();
    await expect(page.getByRole("button", { name: "Unload pallet" })).toHaveCount(0);

    await page.goto("/users");
    await expect(page.getByTestId("forbidden")).toBeVisible();

    // the real guard is the backend
    const api = await apiAs("auditor");
    const occupied = (await (await api.get("/api/pallets/")).json())[0];
    expect((await api.post("/api/pallets/load/", { ...uniquePallet(), destination: "E5" })).status()).toBe(403);
    expect((await api.post(`/api/locations/${occupied.location}/unload/`)).status()).toBe(403);
    expect((await api.get("/api/users/")).status()).toBe(403);
    expect((await api.get("/api/dashboard/")).status()).toBe(200);
    // and nothing changed
    expect((await (await api.get(`/api/pallets/${occupied.id}/`)).json()).is_active).toBe(true);
  });

  test("technician has no dashboard or user admin (UI and API); unauthenticated calls get 401", async ({ page, request }) => {
    await uiLogin(page, "technician");
    await expect(page.getByRole("link", { name: "Dashboard" })).toHaveCount(0);
    await page.goto("/dashboard");
    await expect(page.getByTestId("forbidden")).toBeVisible();

    const api = await apiAs("technician");
    expect((await api.get("/api/dashboard/")).status()).toBe(403);
    expect((await api.get("/api/users/")).status()).toBe(403);
    expect((await api.post("/api/users/", { username: "sneaky", password: "Password-12345", role: "admin" })).status()).toBe(403);

    const anon = await request.get(`${process.env.API_BASE_URL || "http://127.0.0.1:8000"}/api/map/`);
    expect(anon.status()).toBe(401);
  });

  test("anonymous visitor is redirected to login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel("Username").fill("nobody");
    await page.getByLabel("Password").fill("not-a-real-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toContainText("Invalid username or password");
  });
});

test.describe("dashboard, shuttle, freshness", () => {
  test("dashboard figures match the map and the chart covers seven days ending with live today", async ({ page }) => {
    await uiLogin(page, "auditor");
    const mapCounts = await counts(page);

    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByTestId("kpi-occupied")).toHaveText(String(mapCounts.occupied));
    await expect(page.getByTestId("kpi-free")).toHaveText(String(mapCounts.free));
    await expect(page.getByTestId("occupancy-chart")).toBeVisible();

    await page.getByText("View as table").click();
    const rows = page.getByTestId("history-table").locator("tbody tr");
    await expect(rows).toHaveCount(7);
    await expect(rows.last()).toContainText("live");
    for (let i = 0; i < 7; i++) {
      const cells = await rows.nth(i).locator("td").allTextContents();
      expect(Number(cells[1]) + Number(cells[2]), `row ${i} sums to capacity`).toBe(24);
    }
    await expect(page.getByTestId("pallet-table").locator("tbody tr")).toHaveCount(mapCounts.occupied);
  });

  test("shuttle page shows the identifier, status and battery stored in the database", async ({ page }) => {
    const shuttle = await (await (await apiAs("auditor")).get("/api/shuttle/")).json();
    await uiLogin(page, "auditor");
    await page.getByRole("link", { name: "Shuttle" }).click();
    await expect(page.getByTestId("shuttle-id")).toHaveText(shuttle.identifier);
    await expect(page.getByTestId("shuttle-status")).toContainText(new RegExp(shuttle.status, "i"));
    await expect(page.getByTestId("shuttle-battery")).toContainText(`${shuttle.battery_percent}%`);
  });

  test("a change made in one session appears in another within five seconds", async ({ browser }) => {
    const api = await apiAs("technician");
    const target = (await freeCells(api))[0];
    const viewer = await browser.newContext();
    try {
      const page = await viewer.newPage();
      await uiLogin(page, "auditor");
      await expect(page.getByTestId(`cell-${target}`)).toHaveAttribute("data-status", "free");

      expect((await api.post("/api/pallets/load/", { ...uniquePallet(), destination: target })).status()).toBe(201);
      await expect(page.getByTestId(`cell-${target}`)).toHaveAttribute("data-status", "occupied", { timeout: 5000 });

      expect((await api.post(`/api/locations/${target}/unload/`)).status()).toBe(200);
      await expect(page.getByTestId(`cell-${target}`)).toHaveAttribute("data-status", "free", { timeout: 5000 });
    } finally {
      await viewer.close();
    }
  });
});

test.describe("responsive layout", () => {
  test("phone-sized screen shows the whole grid without horizontal scrolling", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
    try {
      const page = await context.newPage();
      await uiLogin(page, "technician");
      const cells = page.locator('[data-testid^="cell-"]');
      await expect(cells).toHaveCount(25);
      await expect(page.getByTestId("cell-A1")).toContainText("TRANSFER");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      const box = await page.getByTestId("cell-E5").boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44); // comfortable touch target
      await expect(page.getByRole("button", { name: "Load pallet" })).toBeVisible();
    } finally {
      await context.close();
    }
  });
});
