import { chromium } from "@playwright/test";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  mode: "emulator",
  server: { host: "127.0.0.1", port: 5198, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
const errors = [];
const button = (p, name) =>
  p.getByRole("button", { name, exact: true }).first();
async function member(label) {
  const p = await browser.newPage({ viewport: { width: 390, height: 890 } });
  p.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      console.log(m.text().slice(0, 140));
  });
  p.on("requestfailed", (r) =>
    console.log(new URL(r.url()).host, r.failure()?.errorText),
  );
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(9000);
  await p.goto("http://127.0.0.1:5198");

  await button(p, "New account").click();
  await p
    .getByLabel("Email", { exact: true })
    .fill(label + crypto.randomUUID() + "@example.com");
  await p.getByLabel("Password").fill(crypto.randomUUID());
  await button(p, "Create account").click();
  await p.getByText("Personal account").waitFor();
  return p;
}
try {
  const a = await member("owner"),
    b = await member("member");
  await a.getByLabel("Add item", { exact: true }).fill("Family tea");
  await button(a, "Add").click();
  await button(a, "Family").click();
  await button(a, "Start sharing this list").click();
  await button(a, "Invite member").click();
  const code = await a.locator("code").textContent();
  await button(b, "Family").click();
  await b.getByPlaceholder("Invitation code").fill(code);
  await button(b, "Join").click();
  await b.getByRole("button", { name: /Family tea/ }).click();
  await a.getByText(/1 \/ 1 collected/).waitFor();
  for (const p of [a, b]) await p.getByText(/Family updates ·/).click();
  await b
    .getByLabel("Family message")
    .fill("Tea picture https://example.org/tea");
  await b.locator(".family-updates input[type=file]").setInputFiles({
    name: "tea.png",
    mimeType: "image/png",
    buffer: await b.screenshot(),
  });
  await b.getByText("Discard attachment").waitFor();
  await button(b, "Share update").click();
  await a.getByRole("link", { name: /example.org/ }).waitFor();
  await a.getByAltText("Shared photo").waitFor();
  await button(a, "Voice · 8s").click();
  await button(a, "Stop recording").waitFor();
  await a.waitForTimeout(700);
  await button(a, "Stop recording").click();
  await a.locator(".family-updates audio").waitFor();
  await button(a, "Share update").click();
  await b.locator(".family-updates audio").waitFor();
  await button(a, "Delete my update").click();
  await b.locator(".family-updates audio").waitFor({ state: "detached" });
  await b.getByLabel("Family nickname").fill("Papa");
  await button(b, "Save name").click();
  for (const p of [a, b]) {
    await p.getByText("Private messages", { exact: true }).click();
    await p.getByLabel("Private recipient").selectOption({ index: 1 });
  }
  await a
    .getByLabel("Private message", { exact: true })
    .fill("Bring two boxes");
  await a.getByRole("button", { name: /Attach names and quantities/ }).click();
  await a.getByRole("button", { name: /Send to Papa/ }).click();
  await b.getByText("Bring two boxes").waitFor();
  await button(b, "Merge into my list").waitFor();
  await button(a, "Details").click();
  await button(a, "Keep in shared pantry").click();
  await b.getByText("Shared pantry · 1").waitFor();
  await b.getByText("Shared pantry · 1").click();
  await button(b, "Family tea · Buy again").click();
  await b.getByText("Shared pantry · 1").click();
  await a.getByText(/0 \/ 1 collected/).waitFor();
  const option = a
    .getByLabel("Assign item")
    .getByRole("option", { name: /Papa/ });
  await option.waitFor({ state: "attached" });
  await a
    .getByLabel("Assign item")
    .selectOption(await option.getAttribute("value"));
  await b.getByText(/Assigned to.*Papa/).waitFor();
  await button(b, "Add my assignments to my list").waitFor();
  await button(b, "Details").click();
  await b.getByLabel("Suggest a replacement").fill("Darjeeling tea");
  await button(b, "Save details").click();
  await button(a, "Approve").click();
  await b.getByRole("button", { name: /Darjeeling tea/ }).waitFor();
  await b.locator("input[name=title]").fill("Salt");
  await b.locator(".add button").click();
  await a.getByRole("button", { name: /Salt/ }).waitFor();
  await b.context().setOffline(true);
  await a.locator("input[name=title]").fill("Coffee");
  await a.locator(".add button").click();
  await a.getByRole("button", { name: /Coffee/ }).waitFor();
  await b.context().setOffline(false);
  await b.reload();
  await b.getByText("Personal account").waitFor();
  await button(b, "Family").click();
  await b.getByRole("button", { name: /Coffee/ }).waitFor();
  a.once("dialog", (d) => d.accept());
  await a.getByRole("button", { name: /Remove Papa/ }).click();
  await b.getByText(/no longer available/).waitFor();
  assert.equal(await b.getByRole("button", { name: /Family tea/ }).count(), 0);
  await button(a, "Account").click();
  await button(a, "Sign out").click();
  await button(a, "Sign in").waitFor();
  assert.equal(await a.getByText("Family tea").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Two isolated accounts, live collaboration, removal and logout passed",
  );
} catch (e) {
  console.log(errors);
  for (const c of browser.contexts())
    console.log((await c.pages()[0].locator("body").innerText()).slice(-400));
  throw e;
} finally {
  await browser.close();
  await server.close();
}
