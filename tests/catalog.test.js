import test from "node:test";
import assert from "node:assert/strict";
import { identify, prices, resolveCode, pen } from "../src/catalog.js";
test("the XO barcode matches only the correct pen and pack", () => {
  assert.equal(identify("8901765126122"), pen);
  assert.equal(identify("Hauser XO"), pen);
  for (const name of [
    "Hauser XO gel pen",
    "8901765126123",
    "Hauser XO 10 pack",
  ])
    assert.deepEqual(prices(name, "item", 1), []);
  assert.deepEqual(prices(pen, "kg", 1), []);
  assert.deepEqual(prices(pen, "item", 10), []);
  for (const o of prices(pen, "item", 5)) assert.equal(o.pack, 5);
});
test("a missing Open Facts record does not mask a match from another directory", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => ({
    ok: true,
    json: async () =>
      url.includes("openfoodfacts")
        ? { product: { brands: "Test", product_name: "Tea", quantity: "1 kg" } }
        : {},
  }));
  assert.equal((await resolveCode("12345678")).title, "Test Tea 1 kg");
});
