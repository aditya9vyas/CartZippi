import { chromium } from "@playwright/test";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  mode: "emulator",
  server: { host: "127.0.0.1", port: 5188, strictPort: true },
});
await server.listen();
const b = await chromium.launch({ channel: "chrome" });
try {
  const page = await b.newPage({ viewport: { width: 390, height: 850 } });
  page.setDefaultTimeout(8000);
  const btn = (name) => page.getByRole("button", { name, exact: true }).first();
  const email = crypto.randomUUID() + "@example.com",
    pass = crypto.randomUUID(),
    phrase = crypto.randomUUID();
  await page.goto("http://127.0.0.1:5188");
  await btn("New account").click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(pass);
  await btn("Create account").click();
  await page.getByLabel("Add item", { exact: true }).fill("Private rice");
  await btn("Add").click();
  await btn("Account").click();
  const open = () =>
    page.getByText("Offline checklist", { exact: true }).click();
  await open();
  await page.locator("input[name=pass]").fill(phrase);
  await page.locator("input[name=repeat]").fill(phrase);
  await page.getByRole("button", { name: /Save offline ·/ }).click();
  await page.getByText(/Offline copy saved/).waitFor();
  await btn("Sign out").click();
  await btn("Sign in").waitFor();
  await page.context().setOffline(true);
  await open();
  await page.locator("input[name=email]").last().fill(email);
  await page.locator("input[name=pass]").fill(phrase);
  await btn("Unlock offline copy").click();
  const rice = page.getByRole("button", { name: /Private rice/ });
  await rice.click();
  await page
    .locator('button[aria-pressed="true"]')
    .filter({ hasText: "Private rice" })
    .waitFor();
  await btn("Lock checklist").click();
  assert.equal(await rice.count(), 0);
  await page.context().setOffline(false);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(pass);
  await btn("Sign in").click();
  await btn("Account").click();
  await open();
  await page.locator("input[name=pass]").fill(phrase);
  await btn("Unlock offline copy").click();
  await btn("Import as separate list").click();
  await page.getByText(/1 \/ 1 collected/).waitFor();
  console.log("Locked offline edits and separate authenticated import passed");
} finally {
  await b.close();
  await server.close();
}
