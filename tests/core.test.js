import test from "node:test";
import assert from "node:assert/strict";
import {
  baskets,
  estimate,
  normalized,
  product,
  receipt,
  paise,
} from "../src/core.js";
test("Prices and units", () => {
  assert.equal(paise("1.12"), 112);
  assert.equal(normalized(900, "g"), 0.9);
  assert.equal(
    estimate([
      { qty: 2, price: 100 },
      { qty: 1, price: null },
    ]),
    null,
  );
  assert.equal(estimate([{ qty: 2, price: 123 }]), 246);
});
test("Fees, missing prices, PIN and minimum basket", () => {
  const items = [
    {
      qty: 2,
      offers: [
        { shop: "A", pin: "1", price: 200 },
        { shop: "B", pin: "1", price: 100 },
      ],
    },
    { qty: 1, offers: [{ shop: "A", pin: "1", price: 20 }] },
  ];
  const shops = [
    { name: "A", fee: 30, min: 0 },
    { name: "B", fee: 70, min: 0 },
  ];
  const r = baskets(items, shops, "1");
  assert.equal(r.rows[0].total, 450);
  assert.equal(r.rows[1].total, null);
  assert.equal(r.best.total, 320);
  assert.equal(baskets(items, shops, "2").best, null);
  shops[1].min = 201;
  assert.equal(baskets(items, shops, "1").best.total, 450);
});
test("Labels and receipt", () => {
  assert.equal(
    product("https://www.amazon.in/Amul-Ghee-1L/dp/B123?v=2"),
    "Amul Ghee 1L",
  );
  assert.equal(product("https://amzn.in/d/abcd"), "");
  assert.equal(receipt("Tea 50\nGrand Total ₹1,245.22\nCash 1300"), "1245.22");
});
