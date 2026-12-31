import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = process.env.SITE
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4195, strictPort: true },
    });
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1366, 390, 320]) {
    const p = await b.newPage({ viewport: { width, height: 820 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(14000);
    await p.addInitScript(() => {
      localStorage.setItem(
        "cz-guest",
        JSON.stringify({ lists: [{ name: "PRIVATE_LEGACY_LIST" }] }),
      );
      window.exposed = false;
      new MutationObserver(() => {
        if (
          document.querySelector('nav,.hero,[aria-label="Add item"]') ||
          document.body?.innerText.includes("PRIVATE_LEGACY_LIST")
        )
          window.exposed = true;
      }).observe(document, { subtree: true, childList: true });
    });
    const site = process.env.SITE || "http://127.0.0.1:4195";
    const button = (name) => p.getByRole("button", { name, exact: true });
    await p.goto(site);
    await button("Sign in").waitFor();
    await button("Continue with Google").waitFor();
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode()));
    });
    await p.screenshot({
      path: "/tmp/czlogin" + width + ".png",
      fullPage: true,
    });
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    await p.keyboard.press("Escape");
    await button("New account").click();
    await button("Create account").waitFor();
    await button("Existing account").click();
    await button("हिंदी").click();
    await button("साइन इन").waitFor();
    assert.equal(await p.evaluate(() => window.exposed), false);
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.goto(site + "/lists?direct=1");
    await button("Sign in").waitFor();
    assert.equal(await p.evaluate(() => window.exposed), false);
    await p.context().setOffline(true);
    await p.reload();
    await button("Sign in").waitFor();
    assert.equal(await p.evaluate(() => window.exposed), false);
    assert.deepEqual(errors, []);
    console.log(
      "Login required for initial, direct and offline visits at",
      width,
    );
    await p.close();
  }
} finally {
  await b.close();
  server?.httpServer.close();
}
