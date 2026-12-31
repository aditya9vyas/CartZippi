import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/shopping.js";
const env = {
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
});
test("quota errors are not zero prices", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    url.includes("identitytoolkit")
      ? Response.json({ users: [{ localId: "owner" }] })
      : new Response(null, { status: 429 }),
  );
  assert.equal((await worker.fetch(request(), env)).status, 429);
});
