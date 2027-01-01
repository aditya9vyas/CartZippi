import { chromium } from "@playwright/test";
import { preview, createServer } from "vite";
import assert from "node:assert/strict";
const live = process.env.CZ_PRODUCTION_SMOKE === "yes";
const hosted = live && process.env.CZ_HOSTED === "yes";
const server = hosted
  ? null
  : live
    ? await preview({
        preview: { host: "127.0.0.1", port: 5198, strictPort: true },
      })
    : await createServer({
        mode: "emulator",
        server: { host: "127.0.0.1", port: 5198, strictPort: true },
      });
if (!live) await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function clickCheck(p) {
  await p.getByRole("button", { name: "Sign in", exact: true }).waitFor();
  assert.equal(await p.locator("nav").count(), 0);
  assert.equal(await p.getByLabel("Add item", { exact: true }).count(), 0);
}
const accounts = [];
const errors = [];
async function page() {
  const p = await browser.newPage({ viewport: { width: 390, height: 850 } });
  p.setDefaultTimeout(live ? 25000 : 7000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(
    hosted ? "https://cartzippi-aditya9vyas.web.app" : "http://127.0.0.1:5198",
  );
  return p;
}
async function login(p, credentials, signup = false) {
  if (signup) await click(p, "New account");
  await p.getByLabel("Email", { exact: true }).fill(credentials.email);
  await p.getByLabel("Password", { exact: true }).fill(credentials.password);
  await click(p, signup ? "Create account" : "Sign in");
  await p.getByText("Personal account").waitFor();
}
async function create() {
  const p = await page();
  const credentials = {
    email: "cz-smoke-" + crypto.randomUUID() + "@example.com",
    password: crypto.randomUUID(),
  };
  await p.getByRole("button", { name: "Sign in", exact: true }).waitFor();
  assert.equal(await p.getByLabel("Add item", { exact: true }).count(), 0);
  await p.evaluate(() =>
    localStorage.setItem(
      "cz-guest",
      JSON.stringify({
        lists: [
          {
            name: "Shopping list",
            id: "legacy",
            items: [{ name: "Only guest", qty: 1 }],
          },
        ],
      }),
    ),
  );
  await login(p, credentials, true);
  accounts.push({ p, credentials });
  assert.equal(await p.getByText("Only guest").count(), 0);
  return p;
}
async function cleanup({ p, credentials }) {
  await p.reload();
  await p.getByText("Personal account").waitFor();
  await click(p, "Family");
  const end = p.getByRole("button", { name: "End sharing" });
  if (await end.isVisible().catch(() => false)) await end.click();
  await click(p, "Account");
  await click(p, "Delete account");
  await p.getByLabel("Confirm password").fill(credentials.password);
  await click(p, "Permanently delete account");
  await clickCheck(p);
  assert.equal(await p.getByText("Only guest", { exact: true }).count(), 0);
  console.log("Temporary account removed");
}
try {
  const a = await create();
  await click(a, "Account");
  await a.getByText("Copy a guest list").click();
  await click(a, "Shopping list (1)");
  await a.getByText("Only guest", { exact: true }).waitFor();
  await click(a, "Home");
  await a.getByLabel("Add item", { exact: true }).fill("Shared tea");
  await click(a, "Add");
  await click(a, "Account");
  await click(a, "Sign out");
  await clickCheck(a);
  await login(a, accounts[0].credentials);
  await click(a, "My lists");
  await a.getByLabel("Choose list").selectOption({ index: 1 });
  await a.getByText("Shared tea", { exact: true }).waitFor();
  console.log("Private restore and guest isolation passed");
  if (!live) {
    const stale = await page();
    await login(stale, accounts[0].credentials);
    await click(a, "Home");
    await a.getByLabel("Add item", { exact: true }).fill("New revision");
    await click(a, "Add");
    await click(a, "Account");
    await a.getByRole("button", { name: "Sign out" }).isEnabled();
    await a.waitForFunction(
      () =>
        !Array.from(document.querySelectorAll("button")).some(
          (b) => b.textContent === "Sign out" && b.disabled,
        ),
    );
    await click(a, "Close");
    await stale.getByLabel("Add item", { exact: true }).fill("Older version");
    await click(stale, "Add");
    await stale.getByText(/Another device saved/).waitFor();
    await stale.close();
    await click(a, "My lists");
    await a.getByRole("button", { name: "Remove", exact: true }).last().click();
    console.log("Stale edit blocked");
  }
  const b = await create();
  assert.equal(await b.getByText("Shared tea").count(), 0);
  await click(a, "Family");
  await click(a, "Start sharing this list");
  await click(a, "Invite member");
  const code = await a.locator("code").textContent();
  await click(b, "Family");
  await b.getByPlaceholder("Invitation code").fill(code);
  await click(b, "Join");
  await b.getByRole("button", { name: /Shared tea/ }).click();
  await a.getByText(/1 \/ 2 collected/).waitFor();
  await b.getByLabel("Family nickname").fill("Papa");
  await click(b, "Save name");
  await a.getByRole("button", { name: /Remove Papa/ }).waitFor();
  await a.getByRole("button", { name: "Details" }).last().click();
  const option = a
    .getByLabel("Assign item")
    .getByRole("option", { name: /Papa/ });
  await a
    .getByLabel("Assign item")
    .selectOption(await option.getAttribute("value"));
  await b.getByText(/Assigned to.*Papa/).waitFor();
  await b.getByRole("button", { name: "Details" }).last().click();
  await b.getByLabel("Suggest a replacement").fill("Alternative tea");
  await click(b, "Save details");
  await click(a, "Approve");
  await b.getByRole("button", { name: /Alternative tea/ }).waitFor();
  console.log("Nickname, assignment and replacement passed");
  await a.getByRole("button", { name: /Remove / }).click();
  await b.getByText(/no longer available/).waitFor();
  await click(a, "End sharing");
  await a.getByRole("button", { name: "Start sharing this list" }).waitFor();
  console.log("Shared list, real-time updates and removal passed");
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(e.message, errors);
  for (const c of browser.contexts())
    console.log((await c.pages()[0].locator("body").innerText()).slice(-330));
  throw e;
} finally {
  try {
    for (const entry of accounts) await cleanup(entry);
  } finally {
    await browser.close();
    await server?.httpServer?.close();
    if (!live) await server.close();
  }
}
