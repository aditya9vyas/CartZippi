import React, { useState } from "react";
import { receiptRows, clean, paise, money } from "./core";
import { Plus, X } from "lucide-react";
export function ReviewReceipt({ ocr, t, store, total, save }) {
  const [rows, set] = useState(() => receiptRows(ocr));
  const [error, show] = useState("");
  const sum = rows.reduce((s, r) => s + paise(r.amount), 0);
  function update(i, key, v) {
    set(rows.map((r, j) => (i === j ? { ...r, [key]: v } : r)));
  }
  return (
    <details className="receipt">
      <summary>
        {t("Review detected products", "सामान जाँचें")} ({rows.length})
      </summary>
      <p>
        {t(
          "Review each label and amount. One row represents a whole line, including any quantity. Remove personal details and non-product entries. This creates a separate list without changing your current cart.",
          "हर पंक्ति का नाम और कुल जाँचें। निजी जानकारी हटाएँ। इससे अलग सूची बनेगी।",
        )}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const distinct = new Set(
            rows.map((r) => clean(r.name).toLowerCase()),
          );
          if (distinct.size !== rows.length || distinct.has(""))
            return show(
              t(
                "Use distinct product names. Combine repeated lines.",
                "नाम अलग रखें। समान पंक्तियाँ जोड़ें।",
              ),
            );
          save(
            clean(e.target.elements.store.value) || store,
            rows.map((r) => ({ name: clean(r.name), price: paise(r.amount) })),
          );
        }}
      >
        <label>
          {t("Receipt store", "बिल की दुकान")}
          <input name="store" maxLength="60" defaultValue={store} required />
        </label>
        {rows.map((r, i) => (
          <div className="line" key={i}>
            <input
              aria-label={"Line " + (i + 1)}
              required
              maxLength="140"
              value={r.name}
              onChange={(e) => update(i, "name", e.target.value)}
            />
            <input
              aria-label={"Amount " + (i + 1)}
              type="number"
              inputMode="decimal"
              min="0"
              step=".01"
              max="99999999"
              required
              value={r.amount}
              onChange={(e) => update(i, "amount", e.target.value)}
            />
            <button
              aria-label={"Remove " + (i + 1)}
              type="button"
              onClick={() => set(rows.filter((_, j) => j !== i))}
            >
              <X />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="link"
          disabled={rows.length >= 100}
          onClick={() => set([...rows, { name: "", amount: "" }])}
        >
          <Plus />
          {t("Add a row", "पंक्ति जोड़ें")}
        </button>
        <div className="line">
          <b>
            {t("Line total", "सामान का कुल")} {money(sum)}
          </b>
          {total !== "" && (
            <small>
              {t("Bill", "बिल")} {money(paise(total))}
            </small>
          )}
        </div>
        {total !== "" && sum !== paise(total) && (
          <p>
            {t("Check the difference before saving.", "अंतर जाँचें।")}{" "}
            {money(Math.abs(sum - paise(total)))}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={!rows.length} className="secondary wide">
          {t("Use reviewed products in a new trip", "नई सूची में जोड़ें")}
        </button>
      </form>
    </details>
  );
}
