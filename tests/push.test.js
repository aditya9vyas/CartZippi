import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { checkTargets, handlePush, validPush } from "../worker/push.js";
function db() {
  const sql = new DatabaseSync(":memory:");
  return {
    prepare(q) {
      const s = sql.prepare(q);
      function bind(...args) {
        return {
          run: () => ({ meta: s.run(...args) }),
          all: () => ({ results: s.all(...args) }),
          first: () => s.get(...args),
        };
      }
      return { ...bind(), bind };
    },
  };
}
function keys() {
  const key = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  }).privateKey.export({ format: "jwk" });
  return {
    priv: key.d,
    pub: Buffer.concat([
      Buffer.of(4),
      Buffer.from(key.x, "base64url"),
      Buffer.from(key.y, "base64url"),
    ]).toString("base64url"),
  };
}
const sub = {
  endpoint: "https://fcm.googleapis.com/fcm/send/test",
  keys: { p256dh: keys().pub, auth: randomBytes(16).toString("base64url") },
};
test("reject untrusted push URLs", () => {
  assert.equal(validPush(sub), true);
  for (const endpoint of [
    "http://fcm.googleapis.com/test",
    "https://example.com/",
    "https://fcm.googleapis.com.example.com/path",
  ])
    assert.equal(validPush({ ...sub, endpoint }), false);
});
test("explicit opt-in, one daily run, delivery and cancellation", async (t) => {
  const key = keys(),
    env = { QUOTA: db(), PUSH_PUBLIC: key.pub, PUSH_PRIVATE: key.priv };
  const post = (body, ok = false) =>
    handlePush(env, "owner", "mock", body, ok, (status) => status);
  const request = {
    action: "subscribe",
    sub,
    targets: [{ name: "Tea 500 g", target: 25000 }],
  };
  assert.equal(await post(request), 403);
  assert.equal(await post(request, true), 200);
  let sends = 0,
    searches = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, sub.endpoint);
    assert.equal(options.headers["content-encoding"], "aes128gcm");
    assert.ok(options.body.length > 0);
    sends++;
    return new Response(null, { status: 201 });
  });
  const search = async () => {
    searches++;
    return { status: 200, rows: [{ title: "Tea 500g", price: 20000 }] };
  };
  await checkTargets(env, search);
  await checkTargets(env, search);
  assert.equal(searches, 1);
  assert.equal(sends, 1);
  assert.equal(await post({ action: "stop" }), 200);
  assert.equal(
    env.QUOTA.prepare("SELECT count(*) as n FROM subscriptions").first().n,
    0,
  );
});
test("private notification needs a recent Firestore message readable by sender", async (t) => {
  const key = keys(),
    env = { QUOTA: db(), PUSH_PUBLIC: key.pub, PUSH_PRIVATE: key.priv };
  const post = (uid, body) =>
    handlePush(env, uid, "mock", body, false, (status) => status);
  assert.equal(
    await post("recipient", { action: "subscribe", sub, targets: [] }),
    200,
  );
  let auth = false,
    sends = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.startsWith("https://firestore.googleapis.com/"))
      return auth
        ? Response.json({
            fields: { at: { timestampValue: new Date().toISOString() } },
          })
        : new Response(null, { status: 403 });
    sends++;
    return new Response(null, { status: 201 });
  });
  const body = {
    action: "message",
    peer: "recipient",
    room: crypto.randomUUID(),
  };
  assert.equal(await post("sender", body), 403);
  assert.equal(sends, 0);
  auth = true;
  assert.equal(await post("sender", body), 200);
  await post("sender", body);
  assert.equal(sends, 1);
});
