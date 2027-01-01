import { buildPushPayload } from "@block65/webcrypto-web-push";
import { pushPublic } from "../src/push-public.js";
import { rankOffers, targetCandidate } from "../src/pack.js";
const day = 86400000;
const ensure = (db) =>
  db
    .prepare(
      "CREATE TABLE IF NOT EXISTS subscriptions(uid TEXT PRIMARY KEY, sub TEXT UNIQUE NOT NULL, targets TEXT NOT NULL, expires INTEGER NOT NULL, lastRun INTEGER DEFAULT 0, lastMessage INTEGER DEFAULT 0)",
    )
    .run();
export function validPush(s) {
  if (
    typeof s?.endpoint !== "string" ||
    s.endpoint.length > 1800 ||
    !URL.canParse(s.endpoint)
  )
    return false;
  const url = new URL(s.endpoint);
  return (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    !url.port &&
    /^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?push\.apple\.com|(?:[a-z0-9-]+\.)?notify\.windows\.com)$/.test(
      url.hostname,
    ) &&
    /^[a-zA-Z0-9_-]{87}$/.test(s.keys?.p256dh) &&
    /^[a-zA-Z0-9_-]{22}$/.test(s.keys?.auth)
  );
}
async function notify(env, row, type) {
  const sub = JSON.parse(row.sub);
  if (!validPush(sub)) return;
  const payload = await buildPushPayload(
    { data: type, options: { ttl: 3600 } },
    sub,
    {
      subject: "https://cartzippi-aditya9vyas.web.app",
      publicKey: env.PUSH_PUBLIC || pushPublic,
      privateKey: env.PUSH_PRIVATE,
    },
  );
  const result = await fetch(sub.endpoint, {
    ...payload,
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if ([404, 410].includes(result.status))
    await env.QUOTA.prepare("DELETE FROM subscriptions WHERE uid=? AND sub=?")
      .bind(row.uid, row.sub)
      .run();
  return result.ok;
}
export async function handlePush(env, uid, token, body, approved, reply) {
  const db = env.QUOTA;
  if (!db || !env.PUSH_PRIVATE || !uid) return reply(503);
  const now = Date.now();
  await ensure(db);
  if (body.action === "stop") {
    await db.prepare("DELETE FROM subscriptions WHERE uid=?").bind(uid).run();
    return reply(200);
  }
  if (body.action === "message") {
    const { room, peer } = body;
    if (
      !/^[\w-]{36}$/.test(room) ||
      !/^[\w-]{1,128}$/.test(peer) ||
      uid === peer
    )
      return reply(400);
    // Firestore enforces current membership and the sender/recipient path.
    const doc = await fetch(
      "https://firestore.googleapis.com/v1/projects/cartzippi-aditya9vyas/databases/(default)/documents/groups/" +
        room +
        "/outbox/" +
        encodeURIComponent(uid) +
        "/to/" +
        peer +
        "?mask.fieldPaths=at",
      {
        headers: { Authorization: "Bearer " + token },
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!doc.ok) return reply(403);
    const sent = Date.parse((await doc.json()).fields?.at?.timestampValue);
    if (!Number.isFinite(sent) || Math.abs(now - sent) > 90000)
      return reply(403);
    const target = await db
      .prepare(
        "UPDATE subscriptions SET lastMessage=? WHERE uid=? AND expires>? AND lastMessage<? RETURNING uid,sub",
      )
      .bind(now, peer, now, now - 90000)
      .first();
    if (target) await notify(env, target, "family").catch(() => {});
    return reply(200);
  }
  if (body.action !== "subscribe" || !validPush(body.sub)) return reply(400);
  const targets = body.targets;
  if (
    !Array.isArray(targets) ||
    targets.length > 3 ||
    targets.some(
      (t) =>
        typeof t?.name !== "string" ||
        !t.name.trim() ||
        t.name.length > 140 ||
        /https?:\/\//i.test(t.name) ||
        !Number.isSafeInteger(t.target) ||
        t.target < 0,
    )
  )
    return reply(400);
  if (targets.length && !approved) return reply(403);
  const sub = JSON.stringify({
    endpoint: body.sub.endpoint,
    keys: { p256dh: body.sub.keys.p256dh, auth: body.sub.keys.auth },
    expirationTime: null,
  });
  const expires = now + 30 * day;
  await db
    .prepare(
      "INSERT INTO subscriptions(uid,sub,targets,expires) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET sub=excluded.sub, targets=excluded.targets,expires=excluded.expires",
    )
    .bind(
      uid,
      sub,
      JSON.stringify(targets.map(({ name, target }) => ({ name, target }))),
      expires,
    )
    .run();
  return reply(200, { expires });
}
export async function checkTargets(env, search) {
  const db = env.QUOTA,
    now = Date.now();
  await ensure(db);
  await db
    .prepare("DELETE FROM subscriptions WHERE expires<=?")
    .bind(now)
    .run();
  const { results } = await db
    .prepare(
      "SELECT uid,sub,targets FROM subscriptions WHERE targets!='[]' AND lastRun<? ORDER BY lastRun LIMIT 4",
    )
    .bind(now - 23 * 3600000)
    .all();
  for (const row of results) {
    const locked = await db
      .prepare(
        "UPDATE subscriptions SET lastRun=? WHERE uid=? AND sub=? AND lastRun<?",
      )
      .bind(now, row.uid, row.sub, now - 23 * 3600000)
      .run();
    if (!locked.meta.changes) continue;
    for (const { name, target } of JSON.parse(row.targets)) {
      const result = await search(name);
      if (result.status !== 200) break;
      if (
        rankOffers(result.rows, name, 1, "item").some((r) =>
          targetCandidate(name, r, target),
        )
      ) {
        const stillActive = await db
          .prepare(
            "SELECT uid FROM subscriptions WHERE uid=? AND sub=? AND targets=?",
          )
          .bind(row.uid, row.sub, row.targets)
          .first();
        if (stillActive) await notify(env, row, "price").catch(() => {});
        break;
      }
    }
  }
}
