import { rankOffers } from "./pack";
import React, { useState, useEffect } from "react";
import { money } from "./core";
const endpoint = import.meta.env.VITE_SHOPPING_ENDPOINT;
const bySession = new WeakMap();
export function ShoppingNotice({ t }) {
  return endpoint?.startsWith("https://") ? (
    <small>
      {t(
        "Shopping searches send the product name or barcode to SerpApi. Results may be reused for 15 minutes.",
        "खोज के लिए उत्पाद का नाम या बारकोड SerpApi को भेजा जाता है। परिणाम 15 मिनट तक दोबारा दिख सकते हैं।",
      )}
    </small>
  ) : null;
}
export function Shopping({ query, user, t, select, selected, size, unit }) {
  const [result, set] = useState(null);
  useEffect(() => {
    if (!endpoint?.startsWith("https://") || !query) return;
    if (!bySession.has(user)) bySession.set(user, new Map());
    const cache = bySession.get(user);
    const key = query.trim().replace(/\s+/g, " ").toLowerCase();
    const saved = cache.get(key);
    if (saved && Date.now() - saved.time < 900000) {
      set({ ...saved.data, query, status: 200 });
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ q: query }),
          signal: ctrl.signal,
          referrerPolicy: "no-referrer",
          redirect: "error",
        });
        const data = await response.json();
        if (response.ok && !ctrl.signal.aborted) {
          if (cache.size >= 40) cache.delete(cache.keys().next().value);
          cache.set(key, { time: Date.now(), data });
        }
        if (!ctrl.signal.aborted)
          set({ query, ...data, status: response.status });
      } catch {
        if (!ctrl.signal.aborted) set({ query, status: 503 });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, user]);
  if (!endpoint?.startsWith("https://") || !query) return null;
  if (result?.query !== query)
    return (
      <p role="status">
        {t("Searching Google Shopping India…", "Google Shopping पर खोज रहे हैं…")}
      </p>
    );
  if (result.status === 403)
    return (
      <p role="status">
        {t(
          "Live search requires an approved account. Store links are available below.",
          "लाइव खोज के लिए स्वीकृत खाता चाहिए। नीचे दुकान के लिंक हैं।",
        )}
      </p>
    );
  if (result.status !== 200)
    return (
      <p role="status">
        {result.status === 429
          ? t("Search quota reached.", "खोज सीमा पूरी हुई।")
          : t(
              "Shopping search unavailable. Try the store links below.",
              "खोज उपलब्ध नहीं है। नीचे दुकान के लिंक देखें।",
            )}
      </p>
    );
  if (!result.rows?.length)
    return <p>{t("No INR listings found.", "रुपये में कोई कीमत नहीं मिली।")}</p>;
  return (
    <section>
      <h3>
        Google Shopping · {new Date(result.checked).toLocaleTimeString("en-IN")}
      </h3>
      <p>
        {t(
          "Possible matches via SerpApi. Check pack size, PIN, fees and stock. Confirm matching packs to include them in totals.",
          "SerpApi के संभावित परिणाम। पैक, पिन, शुल्क और स्टॉक जाँचें। सही पैक की पुष्टि करके कुल में जोड़ें।",
        )}
      </p>
      {rankOffers(result.rows, query, size, unit).map((r, i) => (
        <div key={i} className="shopping-row">
          <a
            className="cz-result"
            href={r.url}
            target="_blank"
            rel="noreferrer"
          >
            <strong>
              {r.source} · {money(r.price)} ↗
            </strong>
            <span>{r.title}</span>
          </a>
          <small className={"pack-status " + r.match}>
            {r.match === "same"
              ? t("Size matches · Check variant", "माप समान · प्रकार जाँचें")
              : r.match === "different"
                ? t("Different pack · Excluded", "अलग पैक · शामिल नहीं")
                : t("Check pack size", "पैक का माप जाँचें")}
          </small>
          {(r.match !== "different" || selected(r)) && (
            <button
              type="button"
              className="link"
              aria-pressed={selected(r)}
              onClick={() => select(r, result.checked)}
            >
              {selected(r)
                ? t("Included · Remove", "शामिल · हटाएँ")
                : t("Same pack · Use price", "एक ही पैक · कीमत चुनें")}
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
