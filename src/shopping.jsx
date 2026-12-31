import React, { useState, useEffect } from "react";
import { money } from "./core";
const endpoint = import.meta.env.VITE_SHOPPING_ENDPOINT;
export function Shopping({ query, user, t }) {
  const [result, set] = useState(null);
  useEffect(() => {
    if (!endpoint?.startsWith("https://") || !query) return;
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
          "Possible matches via SerpApi. Check pack size, PIN, fees and stock. Excluded from basket totals.",
          "SerpApi के संभावित परिणाम। पैक, पिन, शुल्क और स्टॉक जाँचें। कुल में शामिल नहीं।",
        )}
      </p>
      {result.rows.map((r, i) => (
        <a
          className="cz-result"
          key={i}
          href={r.url}
          target="_blank"
          rel="noreferrer"
        >
          <strong>
            {r.source} · {money(r.price)} ↗
          </strong>
          <span>{r.title}</span>
        </a>
      ))}
    </section>
  );
}
