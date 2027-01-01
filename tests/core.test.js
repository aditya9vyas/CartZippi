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
import { delivery, migrate, eligibleOffers } from "../src/core.js";
test("Minimums may require a more expensive item at a second shop", () => {
  const offers = (a, b) =>
    ["A", "B"].map((shop, i) => ({ shop, pin: "home", price: [a, b][i] }));
  const items = [
    { qty: 1, offers: offers(1000, 100) },
    { qty: 1, offers: offers(50, 60) },
    { qty: 1, offers: offers(50, 1000) },
  ];
  const shops = [
    { name: "A", fee: 10, min: 0 },
    { name: "B", fee: 20, min: 150 },
  ];
  assert.deepEqual(baskets(items, shops, "home").best, {
    total: 240,
    assignment: ["B", "B", "A"],
  });
  assert.equal(eligibleOffers(items[0].offers, shops, 1)[0].shop, "A");
  assert.equal(eligibleOffers(items[0].offers, shops, 2)[0].total, 220);
});
test("Legacy fees belong only to the active PIN", () => {
  const old = [{ name: "Amazon", fee: 100, min: 99 }];
  const list = migrate({ pin: "452010", lists: [{ shops: old }] }).lists[0];
  assert.deepEqual(delivery(list, "452010"), old);
  assert.deepEqual(delivery(list, "452001"), []);
  assert.deepEqual(delivery(list, ""), []);
});
import { mergeChecklist, savings } from "../src/core.js";
test("Family merges preserve shelf prices, avoid doubles and reopen increased quantities", () => {
  const current = [{ name: "Tea", price: 4300, done: true, qty: 1 }];
  const incoming = [
    { name: "TEA", qty: 2, done: false },
    { name: "Salt", qty: 1, done: false },
  ];
  const make = (name) => ({ name });
  const result = mergeChecklist(current, incoming, make);
  assert.deepEqual(result, [
    { name: "Tea", price: 4300, qty: 2, done: false },
    { name: "Salt", qty: 1, done: false },
  ]);
  assert.deepEqual(mergeChecklist(result, incoming, make), result);
});
test("Savings count comparable bills only and do not double count discounts", () => {
  assert.deepEqual(
    savings([
      { paid: 120, shelf: 150, online: 140 },
      { paid: 50, online: null },
      { paid: 110, online: 100 },
    ]),
    { spent: 280, discounts: 30, net: 10, compared: 2 },
  );
});
import { receiptRows } from "../src/core.js";
test("Receipt candidates skip payment data and tax lines", () => {
  assert.deepEqual(
    receiptRows(
      "Milk 60.00\nTea 1kg ₹150.00\nCGST 2.00\nDiscount 20.00\nGrand Total 192.00\nPaid 200.00",
    ),
    [
      { name: "Milk", amount: "60.00" },
      { name: "Tea 1kg", amount: "150.00" },
    ],
  );
});
test("old offers are excluded and large store sets retain complete and split options", () => {
  const shops = Array.from({ length: 38 }, (_, i) => ({
    name: "s" + i,
    fee: 0,
    min: 0,
  }));
  const rows = [0, 1].map((index) => ({
    qty: 1,
    offers: shops.map(({ name }, i) => ({
      shop: name,
      pin: "A",
      price: i === index + 35 ? 1 : 100,
      at: new Date().toISOString(),
    })),
  }));
  assert.equal(baskets(rows, shops, "A").best.total, 2);
  rows[0].offers[35].at = "2020-01-01";
  const r = baskets(rows, shops, "A");
  assert.equal(r.rows[35].stale, 1);
  assert.equal(r.best.total, 101);
  assert.equal(eligibleOffers([rows[0].offers[35]], shops, 1).length, 0);
});
