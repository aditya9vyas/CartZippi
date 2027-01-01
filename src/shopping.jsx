import { rankOffers, targetCandidate } from "./pack";
import React, { useState, useEffect } from "react";
import { money } from "./core";
const endpoint = import.meta.env.VITE_SHOPPING_ENDPOINT;
const bySession = new WeakMap();
export function ShoppingNotice({ t }) {
  return endpoint?.startsWith("https://") ? (
    <small>
      {t(
        "SerpApi receives the product name or barcode. Checking Amazon and Flipkart can use up to three searches in total. Results may be reused for 15 minutes.",
        "खोज के लिए उत्पाद का नाम या बारकोड SerpApi को भेजा जाता है। कुल तीन खोज तक लग सकती हैं। परिणाम 15 मिनट तक दोबारा दिख सकते हैं।",
      )}
    </small>
  ) : null;
}
export function Shopping({
  searchPin = "",
  query,
  user,
  t,
  select,
  selected,
  size,
  unit,
}) {
  const [result, set] = useState(null);
  useEffect(() => {
    if (!endpoint?.startsWith("https://") || !query) return;
    if (!bySession.has(user)) bySession.set(user, new Map());
    const cache = bySession.get(user);
    const key =
      searchPin + "|" + query.trim().replace(/\s+/g, " ").toLowerCase();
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
          body: JSON.stringify({
            q: query,
            ...(searchPin ? { searchPin } : {}),
          }),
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
  }, [query, user, searchPin]);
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

  return (
    <section>
      <h3>
        Google Shopping + Google Search ·{" "}
        {new Date(result.checked).toLocaleTimeString("en-IN")}
      </h3>
      <small>
        {result.searchPin
          ? t("Search area · ", "खोज क्षेत्र · ") + result.searchPin
          : searchPin
            ? t(
                "PIN unavailable · India-wide results",
                "पिन नहीं मिला · भारत के परिणाम",
              )
            : t("India-wide results", "भारत के परिणाम")}
      </small>
      <p>
        {t(
          "Possible matches via SerpApi. Check pack size, PIN, fees and stock. Confirm matching packs to include them in totals.",
          "SerpApi के संभावित परिणाम। पैक, पिन, शुल्क और स्टॉक जाँचें। सही पैक की पुष्टि करके कुल में जोड़ें।",
        )}
      </p>
      {Object.entries(result.checks || {}).map(([store, status]) =>
        status === "indexed" ? null : (
          <p key={store}>
            {store} ·{" "}
            {status === "quota"
              ? t("Search quota reached", "खोज सीमा पूरी हुई")
              : status === "empty"
                ? t("No INR price found", "कीमत नहीं मिली")
                : t("Search unavailable", "खोज उपलब्ध नहीं है")}
          </p>
        ),
      )}
      {!result.rows.length && (
        <p>{t("No INR listings found.", "रुपये में कोई कीमत नहीं मिली।")}</p>
      )}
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
            {r.indexed && (
              <small>
                {t(
                  "Google indexed price · May be outdated. Verify at the store.",
                  "Google पर दर्ज कीमत पुरानी हो सकती है। दुकान पर जाँचें।",
                )}
              </small>
            )}
            {r.delivery && (
              <small>
                {r.delivery} · {t("Check PIN at checkout", "चेकआउट पर पिन जाँचें")}
              </small>
            )}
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

// Opt in per account and device. Local storage contains timestamps only.
export function usePriceChecks(user, watch) {
  const prefix = "cz-alerts-" + user.uid;
  const [enabled, enable] = useState(
    () => localStorage.getItem(prefix) === "on",
  );
  const [checks, setChecks] = useState({});
  const key = JSON.stringify(watch.filter((w) => w.target != null).slice(0, 3));
  useEffect(() => {
    if (!enabled || !endpoint?.startsWith("https://")) return;
    const ctrl = new AbortController();
    let running = false;
    const tick = async () => {
      if (
        running ||
        !navigator.onLine ||
        document.hidden ||
        ctrl.signal.aborted
      )
        return;
      running = true;
      try {
        const now = Date.now();
        const history = JSON.parse(
          localStorage.getItem(prefix + "-times") || "[]",
        ).filter((t) => now - t < 86400000);
        const alerts = JSON.parse(key);
        if (
          !alerts.length ||
          history.length >= 3 ||
          now - history.at(-1) < 86400000
        )
          return;
        const token = await user.getIdToken();
        for (const { name, target } of alerts) {
          if (ctrl.signal.aborted || document.hidden || history.length >= 3)
            return;
          history.push(Date.now());
          localStorage.setItem(prefix + "-times", JSON.stringify(history));
          const res = await fetch(endpoint, {
            method: "POST",
            redirect: "error",
            referrerPolicy: "no-referrer",
            signal: ctrl.signal,
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ q: name }),
          });
          if (ctrl.signal.aborted) return;
          if (!res.ok) {
            setChecks((old) => ({ ...old, [name]: { error: true } }));
            break;
          }
          const data = await res.json();
          if (ctrl.signal.aborted) return;
          const rows = rankOffers(data.rows, name, 1, "item").filter(
            (r) => r.match !== "different",
          );
          const offer = rows.find((r) => targetCandidate(name, r, target));
          setChecks((old) => ({
            ...old,
            [name]: { checked: data.checked, offer, target },
          }));
          if (
            offer &&
            window.Notification?.permission === "granted" &&
            navigator.serviceWorker?.controller
          ) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (!ctrl.signal.aborted)
              await reg
                ?.showNotification("CartZippi", {
                  body:
                    document.documentElement.lang === "hi"
                      ? "संभावित ऑफ़र मिला। पैक जाँचें।"
                      : "Possible price match. Check the pack in CartZippi.",
                  tag: "cartzippi-target",
                })
                .catch(() => {});
          }
        }
      } catch {
        if (!ctrl.signal.aborted)
          setChecks((old) => ({ ...old, failed: true }));
      } finally {
        running = false;
      }
    };
    const delay = setTimeout(tick, 500),
      timer = setInterval(tick, 3600000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", tick);
    return () => {
      ctrl.abort();
      clearTimeout(delay);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("online", tick);
    };
  }, [key, enabled, user]);
  return {
    enabled,
    checks,
    toggle: () => {
      localStorage.setItem(prefix, enabled ? "off" : "on");
      enable(!enabled);
      setChecks({});
    },
  };
}
