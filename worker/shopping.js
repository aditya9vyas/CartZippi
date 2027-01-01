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
  return rows.slice(0, 10);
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
export default {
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
    if (!query || query.length > 140 || /https?:\/\//i.test(query))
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
      if (!allowed(account, env)) return reply(403);
      if (!env.QUOTA) return reply(503);
      if (!(await reserve(env.QUOTA))) return reply(429);
      const params = new URLSearchParams({
        engine: "google_shopping",
        q: query,
        google_domain: "google.co.in",
        gl: "in",
        hl: "en",
        api_key: env.SERPAPI_KEY,
      });
      const response = await fetch(
        "https://serpapi.com/search.json?" + params,
        { signal: AbortSignal.timeout(13000) },
      );
      if (!response.ok) return reply(response.status === 429 ? 429 : 502);
      const data = await response.json();
      if (data.error) return reply(502);
      return reply(200, { rows: listings(data), checked: Date.now() });
    } catch {
      return reply(502);
    }
  },
};
