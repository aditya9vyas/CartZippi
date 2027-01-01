import { test } from "node:test";
import assert from "node:assert/strict";
import { packMatch, rankOffers } from "../src/pack.js";
test("volume, weight and multipacks stay distinct", () => {
  const match = (s) => packMatch("Amul Ghee 1L", s, 1, "item");
  for (const s of ["1000 ml", "1 litre", "1,000 ml", "1 ltr"])
    assert.equal(match(s), "same", s);
  for (const s of [
    "1kg",
    "500 ml",
    "2 × 500 ml",
    "1L x 2",
    "pack of 2 1 litre",
  ])
    assert.equal(match(s), "different", s);
  for (const s of ["Amul Ghee", "1L + 200ml", "1L / 500ml"])
    assert.equal(match(s), "unknown");
  assert.equal(packMatch("Tea 0.5 kg", "Tea 500g", 1, "item"), "same");
  assert.equal(packMatch("Tea", "Tea 500g", 1, "kg"), "different");
});
test("pen count is independent of cart quantity", () => {
  assert.equal(packMatch("XO", "XO Pack of 10", 1, "item"), "different");
  assert.equal(packMatch("XO", "XO (5 Pcs.)", 5, "item"), "same");
  assert.equal(packMatch("XO", "XO blue", 5, "item"), "unknown");
});
test("pack matches rank before cheaper small packs", () => {
  const rows = ["250 g", "Tea", "500 g", "0.5 kg"].map((title, price) => ({
    title,
    price,
  }));
  assert.deepEqual(
    rankOffers(rows, "Tea 500 g", 1, "item").map((r) => r.price),
    [2, 3, 1, 0],
  );
});
test("alerts skip unrelated bargains", async () => {
  const { targetCandidate } = await import("../src/pack.js");
  assert.equal(
    targetCandidate(
      "Amul Ghee 1L",
      { title: "Ghee 1L", price: 100, match: "same" },
      300,
    ),
    false,
  );
  assert.equal(
    targetCandidate(
      "Amul Ghee 1L",
      { title: "Amul Pure Ghee 1 litre", price: 100, match: "same" },
      300,
    ),
    true,
  );
});
