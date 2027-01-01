import snapshot from "../src/prices.json" with { type: "json" };
import { chromium, firefox, webkit } from "@playwright/test";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  mode: "emulator",
  server: { host: "127.0.0.1", port: 4173, strictPort: true },
});
await server.listen();
const engine = process.env.CZ_ENGINE;
const b =
  engine === "webkit"
    ? await webkit.launch()
    : engine === "firefox"
      ? await firefox.launch()
      : await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1366, 390, 320]) {
    const p = await b.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.setDefaultTimeout(6000);
    const pilot =
      process.env.VITE_SHOPPING_ENDPOINT === "https://test.invalid/prices";
    if (pilot)
      await p.route("https://test.invalid/prices", (route) =>
        route.fulfill({
          json: {
            checked: Date.now(),
            searchPin: route.request().postDataJSON().searchPin,
            rows: [
              {
                title: "Hauser XO Pack of 10",
                price: 50,
                source: "Multipack Store",
                url: "https://example.com/ten",
              },
              {
                title: "Hauser XO Blue",
                price: 100,
                source: "Sample retailer",
                url: "https://example.com",
              },
            ],
          },
        }),
      );
    await p.goto("http://127.0.0.1:4173");
    await p.getByRole("button", { name: "New account" }).click();
    await p
      .getByLabel("Email", { exact: true })
      .fill(crypto.randomUUID() + "@example.com");
    await p.getByLabel("Password").fill(crypto.randomUUID());
    await p.getByRole("button", { name: "Create account" }).click();
    await p.getByText("Personal account").waitFor();

    const btn = (name) => p.getByRole("button", { name, exact: true }).first();
    await btn("Amul Ghee 1L").waitFor();
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode()));
    });
    await p.screenshot({ path: "/tmp/cart" + width + ".png", fullPage: true });
    const fits = async () =>
      assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    await fits();
    await btn("Set PIN").click();
    await p.locator("#pin").fill("452010");
    await p.locator("input[name=usePin]").check();
    await btn("Save PIN").click();
    await p.getByLabel("Search product").fill("8901765126122");
    await btn("Compare").click();
    await p.getByText("900cart · Blue ↗").waitFor();
    if (pilot) {
      await p.getByText("Sample retailer · ₹1 ↗").waitFor();
      await p.getByText("Search area · 452010").waitFor();
    }
    await p.getByPlaceholder("₹", { exact: true }).fill("12");
    if (Date.now() - snapshot.at <= 86400000)
      await p.getByText(/Save online ₹2 /).waitFor();
    else await p.getByText(/Expired prices excluded/).waitFor();
    if (pilot) {
      await p.getByText("Different pack · Excluded").waitFor();
      assert.equal(
        await p
          .locator(".shopping-row")
          .filter({ hasText: "Multipack Store" })
          .locator("button")
          .count(),
        0,
      );
      await btn("Same pack · Use price").click();
      await p.getByText(/Save online ₹11 /).waitFor();
      await btn("Included · Remove").click();
      if (Date.now() - snapshot.at <= 86400000)
        await p.getByText(/Save online ₹2 /).waitFor();
      else await p.getByText(/Expired prices excluded/).waitFor();
    }
    await btn("Pack of 5").click();
    await p.getByText("Topperskit · Blue ↗").waitFor();
    assert.equal(
      await p.getByPlaceholder("₹", { exact: true }).inputValue(),
      "",
    );
    await p.getByPlaceholder("₹", { exact: true }).fill("45");
    if (Date.now() - snapshot.at <= 86400000)
      await p.getByText(/Save in store ₹5 /).waitFor();
    else await p.getByText(/Expired prices excluded/).waitFor();
    await fits();
    await btn("Close").click();
    await btn("Amul Ghee 1L").click();
    await p.getByText("Optional price and delivery adjustments").click();
    await p.getByPlaceholder("₹", { exact: true }).fill("500");
    await p.getByLabel("Amazon price").fill("420");
    await p.getByLabel("Amazon fee").fill("30");
    await p.getByText("Save online ₹50 (10%)").waitFor();
    await btn("Add to list").click();
    await btn("View lists").click();
    await btn("Collect Amul Ghee 1L").click();
    await btn("Finish trip").click();
    await p.getByLabel("Amount actually paid").fill("410");
    await btn("Confirm purchase").click();
    await p.getByText(/Saved offline ₹40/).waitFor();
    await btn("Close").click();
    await btn("Pantry").click();
    if (pilot) {
      await btn("Alerts").click();
      await p.locator("input[name=name]").fill("Hauser XO Blue");
      await p.locator("input[name=target]").fill("30");
      await btn("Set alert").click();
      await btn("Enable daily checks").click();
      await p.getByText(/Sample retailer · ₹1/).waitFor();
      await btn("Stop daily checks").click();
      await p.getByLabel("Delete alert").first().click();
      await btn("Close").click();
    }
    await p
      .getByRole("button", { name: /Amul Ghee 1L/ })
      .first()
      .waitFor();
    await fits();
    await p
      .getByRole("button", { name: /Amul Ghee 1L/ })
      .first()
      .click();
    await p.getByText(/Lowest recorded shelf price/).waitFor();
    await btn("Close").click();
    await btn("History").click();
    await p.getByText("Net savings in store").waitFor();
    await p.locator(".stats").getByText("₹40", { exact: true }).waitFor();
    await btn("Pantry").click();
    await p.context().setOffline(true);
    await p.getByText(/Keep this tab open/).waitFor();
    await btn("Add").click();
    await p.context().setOffline(false);
    await p.getByText(/Keep this tab open/).waitFor({ state: "detached" });
    await btn("Family").click();
    await p.locator("[name=copy]").fill("Home\n☐ Tea × 3");
    await btn("Import as new list").click();
    await btn("Collect Tea").waitFor();
    await btn("Family").click();
    await p.locator("[name=copy]").fill("Updated\n☐ Tea × 4\n☐ Rice × 2");
    await btn("Merge into Home").click();
    await btn("Collect Rice").waitFor();
    assert.equal(await btn("Collect Tea").count(), 1);
    await btn("Language").click();
    await fits();
    await btn("Account").click();
    await btn("साइन आउट").click();
    await btn("Sign in").waitFor();
    assert.equal(await p.locator("nav").count(), 0);
    assert.deepEqual(errors, []);
    console.log("Passed", width);
    await p.close();
  }
} finally {
  await b.close();
  await server.close();
}
