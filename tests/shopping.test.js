import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker, { reserve } from "../worker/shopping.js";
function quota() {
  const db = new DatabaseSync(":memory:");
  db.exec(
    readFileSync(new URL("../worker/schema.sql", import.meta.url), "utf8"),
  );
  return {
    prepare(sql) {
      return {
        bind(value) {
          return {
            run() {
              return { meta: db.prepare(sql).run(value) };
            },
          };
        },
      };
    },
  };
}
test("shared 31 day cap and expiry", async () => {
  const db = quota(),
    now = Date.now();
  const results = await Promise.all(
    Array.from({ length: 245 }, () => reserve(db, now)),
  );
  assert.equal(results.filter(Boolean).length, 240);
  assert.equal(await reserve(db, now + 30 * 86400000), false);
  assert.equal(await reserve(db, now + 31 * 86400000), true);
});
const env = {
  QUOTA: quota(),
  FIREBASE_API_KEY: "test",
  ALLOWED_UIDS: "owner",
  SERPAPI_KEY: "private",
};
function request(token = "token") {
  return new Request("https://example.com", {
    method: "POST",
    headers: {
      Origin: "https://cartzippi-aditya9vyas.web.app",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({ q: "Tea 500g", pin: "123456", email: "ignored" }),
  });
}
test("unapproved users never spend quota", async (t) => {
  const calls = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ users: [{ localId: "other" }] }),
  );
  assert.equal((await worker.fetch(request(""), env)).status, 401);
  assert.equal((await worker.fetch(request(), env)).status, 403);
  assert.equal(calls.mock.calls.length, 1);
});
test("India shopping request excludes personal fields and filters results", async (t) => {
  const row = {
    title: "Tea",
    delivery: "Free delivery over ₹500",
    price: "₹100",
    extracted_price: 100,
    source: "Test",
    product_link: "https://example.org/",
  };
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.startsWith("https://identitytoolkit."))
      return Response.json({ users: [{ localId: "owner" }] });
    const p = new URL(url).searchParams;
    assert.equal(p.get("gl"), "in");
    if (p.get("engine") === "google")
      return Response.json({ organic_results: [] });
    assert.equal(p.get("q"), "Tea 500g");
    assert.doesNotMatch(url, /123456|ignored|token/);
    return Response.json({
      shopping_results: [
        row,
        { ...row, price: "$100" },
        { ...row, product_link: "javascript:void(0)" },
      ],
    });
  });
  const res = await worker.fetch(request(), env);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.rows.length, 1);
  assert.equal(data.rows[0].price, 10000);
  assert.equal(data.rows[0].delivery, "Free delivery over ₹500");
});
test("quota errors are not zero prices", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    url.includes("identitytoolkit")
      ? Response.json({ users: [{ localId: "owner" }] })
      : new Response(null, { status: 429 }),
  );
  assert.equal((await worker.fetch(request(), env)).status, 429);
});
test("only approved verified emails can spend quota without a UID grant", async () => {
  const { allowed } = await import("../worker/shopping.js");
  const user = {
    localId: "sample",
    email: "pilot@example.com",
    emailVerified: true,
  };
  const rule = { ALLOWED_EMAILS: "Pilot@example.com" };
  assert.equal(allowed(user, rule), true);
  assert.equal(allowed({ ...user, emailVerified: false }, rule), false);
  assert.equal(allowed({ ...user, disabled: true }, rule), false);
  assert.equal(allowed({ ...user, email: "another@example.com" }, rule), false);
  assert.equal(allowed(user, {}), false);
  assert.equal(allowed(user, { ALLOWED_EMAILS: "verified-users" }), true);
});
test("local shopping uses only exact Indian postal matches", async (t) => {
  const { findPin } = await import("../worker/shopping.js");
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json([
      {
        name: "452010",
        country_code: "IN",
        target_type: "Postal Code",
        canonical_name: "452010,Madhya Pradesh,India",
      },
    ]),
  );
  assert.equal(await findPin(undefined), "");
  assert.equal(await findPin("000000"), "");
  assert.equal(mock.mock.calls.length, 0);
  assert.equal(await findPin("452011"), "");
  assert.equal(await findPin("452010"), "452010,Madhya Pradesh,India");
});

test("retains Amazon past ten and checks only missing Flipkart", async (t) => {
  const queries = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.startsWith("https://identitytoolkit."))
      return Response.json({ users: [{ localId: "owner" }] });
    const p = new URL(url).searchParams;
    queries.push(p.get("q"));
    if (p.get("engine") === "google_shopping")
      return Response.json({
        shopping_results: Array.from({ length: 11 }, (_, i) => ({
          title: "Tea",
          source: i === 10 ? "Amazon.in" : "Other",
          price: "₹20",
          extracted_price: 20,
          link: "https://example.org/" + i,
        })),
      });
    const product = {
      title: "Tea 500g",
      link: "https://www.flipkart.com/tea/p/itm123",
      rich_snippet: { bottom: { extensions: ["₹1,299.50", "In stock"] } },
    };
    return Response.json({
      organic_results: [
        product,
        { ...product, link: "https://flipkart.com.fake.org/tea/p/itm345" },
        { ...product, link: product.link + "4", extensions: ["Out of stock"] },
      ],
    });
  });
  const data = await (await worker.fetch(request(), env)).json();
  assert.deepEqual(queries, ["Tea 500g", "site:flipkart.com Tea 500g"]);
  assert.equal(data.rows.length, 12);
  assert.equal(data.rows[10].source, "Amazon.in");
  assert.equal(data.rows[11].price, 129950);
});
test("only Amazon product pages with an unambiguous INR amount qualify", async () => {
  const { indexedOffers } = await import("../worker/retailers.js");
  const row = {
    title: "Tea",
    link: "https://www.amazon.in/Tea/dp/B012345678",
    extensions: ["₹220"],
  };
  assert.equal(
    indexedOffers({ organic_results: [row] }, "Amazon")[0].price,
    22000,
  );
  for (const extensions of [
    ["₹5/month"],
    ["₹10", "₹200"],
    ["₹10 - ₹50"],
    ["$200"],
    ["₹0"],
  ])
    assert.equal(
      indexedOffers({ organic_results: [{ ...row, extensions }] }, "Amazon")
        .length,
      0,
    );
});
