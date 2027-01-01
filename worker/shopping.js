import { stores, merchant, indexedOffers } from "./retailers.js";
import { handlePush, checkTargets } from "./push.js";
// Private pilot. Deploy separately from Firebase Hosting.
const origin = "https://cartzippi-aditya9vyas.web.app";
export function listings(data) {
  const rows = [];
  for (const row of data.shopping_results ?? []) {
    const { title, source, extracted_price: amount, price } = row ?? {};
    if (
      typeof title !== "string" ||
      typeof source !== "string" ||
      !/^\s*(₹|INR\b)/i.test(price) ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 99999999
    )
      continue;
    const url = [row.link, row.product_link].find(
      (value) =>
        typeof value === "string" &&
        URL.canParse(value) &&
        new URL(value).protocol === "https:",
    );
    if (url)
      rows.push({
        delivery:
          typeof row.delivery === "string" ? row.delivery.slice(0, 140) : "",
        title: title.slice(0, 200),
        source: source.slice(0, 80),
        price: Math.round(amount * 100),
        url,
      });
  }
  const selected = rows.slice(0, 10);
  for (const store of stores) {
    const extra = rows.filter(
      (row) => merchant(row.source) === store && !selected.includes(row),
    );
    selected.push(...extra.slice(0, 4));
  }
  return selected;
}
// One shared rolling limit across all allowed users and worker instances.
// Store only timestamps. Reserve before contacting the provider, even on failure.
export async function reserve(db, now = Date.now()) {
  const cutoff = now - 31 * 86400000;
  await db
    .prepare("DELETE FROM searches WHERE requested <= ?")
    .bind(cutoff)
    .run();
  const result = await db
    .prepare(
      "INSERT INTO searches(requested) SELECT ? WHERE (SELECT COUNT(*) FROM searches) < 240",
    )
    .bind(now)
    .run();
  return result.meta.changes === 1;
}
export function allowed(account, env) {
  if (!account?.localId || account.disabled) return false;
  if (
    env.ALLOWED_UIDS?.split(",")
      .map((id) => id.trim())
      .includes(account.localId)
  )
    return true;
  if (!account.email || account.emailVerified !== true) return false;
  return (
    env.ALLOWED_EMAILS === "verified-users" ||
    (env.ALLOWED_EMAILS || "")
      .toLowerCase()
      .split(",")
      .map((x) => x.trim())
      .includes(account.email.toLowerCase())
  );
}
export async function findPin(pin) {
  if (typeof pin !== "string" || !/^([1-9]\d{5})$/.test(pin)) return "";
  try {
    const response = await fetch(
      "https://serpapi.com/locations.json?q=" +
        encodeURIComponent(pin + ", India") +
        "&limit=4",
      { signal: AbortSignal.timeout(3500) },
    );
    if (!response.ok) return "";
    const row = (await response.json()).find(
      (r) =>
        r.name === pin &&
        r.country_code === "IN" &&
        r.target_type === "Postal Code" &&
        r.canonical_name?.startsWith(pin + ",") &&
        r.canonical_name.endsWith(",India"),
    );
    return row?.canonical_name || "";
  } catch {
    return "";
  }
}
async function search(env, query, searchPin, interactive = false) {
  if (!env.QUOTA) return { status: 503 };
  if (!(await reserve(env.QUOTA))) return { status: 429 };
  const params = new URLSearchParams({
    engine: "google_shopping",
    q: query,
    google_domain: "google.co.in",
    gl: "in",
    hl: "en",
    api_key: env.SERPAPI_KEY,
  });
  const location = await findPin(searchPin);
  if (location) params.set("location", location);
  const response = await fetch("https://serpapi.com/search.json?" + params, {
    signal: AbortSignal.timeout(13000),
  }).catch(() => new Response(null, { status: 502 }));
  if (response.status === 429) return { status: 429 };
  const data = response.ok ? await response.json() : {};
  const rows = listings(data);
  const missing = stores.filter(
    (store) => !rows.some((row) => merchant(row.source) === store),
  );
  const checks = {};
  if (interactive) {
    const results = await Promise.allSettled(
      missing.map(async (store) => {
        if (!(await reserve(env.QUOTA))) return "quota";
        const scoped = new URLSearchParams(params);
        scoped.set("engine", "google");
        scoped.set(
          "q",
          (store === "Amazon" ? "site:amazon.in" : "site:flipkart.com") +
            " " +
            query,
        );
        const res = await fetch("https://serpapi.com/search.json?" + scoped, {
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) return res.status === 429 ? "quota" : "unavailable";
        const payload = await res.json();
        if (payload.error && !Array.isArray(payload.organic_results))
          return "unavailable";
        const offers = indexedOffers(payload, store);
        rows.push(...offers);
        return offers.length ? "indexed" : "empty";
      }),
    );
    results.forEach((r, i) => {
      checks[missing[i]] = r.status === "fulfilled" ? r.value : "unavailable";
    });
  }
  if (!rows.length && (!response.ok || data.error)) return { status: 502 };
  return {
    status: 200,
    rows,
    checks,
    checked: Date.now(),
    searchPin: location ? searchPin : "",
  };
}
export default {
  async scheduled(event, env) {
    await checkTargets(env, (q) => search(env, q));
  },
  async fetch(req, env) {
    if (req.headers.get("Origin") !== origin)
      return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "POST",
      "Cache-Control": "no-store",
    };
    const reply = (status, data = {}) =>
      Response.json(data, { status, headers });
    if (req.method === "OPTIONS") return new Response(null, { headers });
    if (req.method !== "POST") return reply(405);
    const token = req.headers
      .get("Authorization")
      ?.match(/^Bearer (\S+)$/)?.[1];
    if (!token) return reply(401);
    if (
      !env.SERPAPI_KEY ||
      !env.FIREBASE_API_KEY ||
      (!env.ALLOWED_UIDS && !env.ALLOWED_EMAILS)
    )
      return reply(503);
    const body = await req.json().catch(() => null);
    const query = typeof body?.q === "string" ? body.q.trim() : "";
    if (
      !body?.action &&
      (!query || query.length > 140 || /https?:\/\//i.test(query))
    )
      return reply(400);
    try {
      const auth = await fetch(
        "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" +
          encodeURIComponent(env.FIREBASE_API_KEY),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken: token }),
          signal: AbortSignal.timeout(5000),
        },
      );
      if (!auth.ok) return reply(401);
      const account = (await auth.json()).users?.[0];
      if (!account?.localId || account.disabled) return reply(403);
      if (body?.action)
        return await handlePush(
          env,
          account.localId,
          token,
          body,
          allowed(account, env),
          reply,
        );
      if (!allowed(account, env)) return reply(403);
      const { status, ...data } = await search(
        env,
        query,
        body.searchPin,
        true,
      );
      return reply(status, data);
    } catch {
      return reply(502);
    }
  },
};
