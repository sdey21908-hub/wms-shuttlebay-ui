import { expect, test } from "@playwright/test";
import { creds, uiLogin } from "./helpers";

test("admin creates a technician who can log in, then removes their access", async ({ page, browser }) => {
  const username = `e2e_user_${Date.now().toString(36)}`;
  const password = `Pw-${Date.now().toString(36)}-e2e-ok`; // generated per run, disposable

  await uiLogin(page, "admin");
  await page.getByRole("link", { name: "Users" }).click();

  // an admin cannot remove or demote themselves from the UI
  const adminRow = page.getByTestId(`user-row-${creds("admin").username}`);
  await expect(adminRow.getByRole("button", { name: "Remove access" })).toBeDisabled();

  // weak password is rejected with a visible message
  await page.getByLabel("Username").fill(username);
  await page.getByLabel(/^Password/).fill("short");
  await page.getByRole("button", { name: "Create user" }).click();
  await expect(page.getByText("Password must be 12-128 characters long.")).toBeVisible();

  await page.getByLabel(/^Password/).fill(password);
  await page.getByRole("region", { name: "Create user" }).getByLabel(/^Role/).selectOption("technician");
  await page.getByRole("button", { name: "Create user" }).click();
  await expect(page.getByRole("status").filter({ hasText: `${username} created as Technician` })).toBeVisible();
  const row = page.getByTestId(`user-row-${username}`);
  await expect(row).toContainText("Active");

  // the new technician can log in and can operate stock, but not administer users
  const techContext = await browser.newContext();
  try {
    const tech = await techContext.newPage();
    await tech.goto("/login");
    await tech.getByLabel("Username").fill(username);
    await tech.getByLabel("Password").fill(password);
    await tech.getByRole("button", { name: "Sign in" }).click();
    await expect(tech.getByTestId("current-user")).toHaveText(username);
    await expect(tech.getByRole("button", { name: "Load pallet" })).toBeVisible();
    await expect(tech.getByRole("link", { name: "Users" })).toHaveCount(0);

    // admin removes access: the open session is cut off and login stops working
    await row.getByRole("button", { name: "Remove access" }).click();
    await page.getByRole("dialog", { name: /Remove access/ }).getByRole("button", { name: "Remove access" }).click();
    await expect(row).toContainText("Removed");
    await expect(tech).toHaveURL(/\/login$/, { timeout: 8000 });

    await tech.getByLabel("Username").fill(username);
    await tech.getByLabel("Password").fill(password);
    await tech.getByRole("button", { name: "Sign in" }).click();
    await expect(tech.getByRole("alert")).toContainText("Invalid username or password");
  } finally {
    await techContext.close();
  }
});
