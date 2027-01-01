import React, { useState } from "react";
import { money, savings, purchaseSeries } from "./core";
import { TrendingDown, Wallet, ReceiptText } from "lucide-react";

export function Spending({ trips, t }) {
  const [month, filter] = useState("");
  const ym = (at) =>
    new Date(at).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "long",
    });
  const months = [...new Set(trips.map((r) => ym(r.at)))];
  const stats = savings(
    month ? trips.filter((r) => ym(r.at) === month) : trips,
  );
  return (
    <section className="spending">
      <div className="line">
        <h3>{t("Shopping summary", "खरीदारी का सार")}</h3>
        <select
          aria-label="Summary period"
          value={month}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">{t("All time", "सभी महीने")}</option>
          {months.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <div className="stats">
        <div>
          <Wallet />
          <small>{t("Amount paid", "कुल भुगतान")}</small>
          <strong>{money(stats.spent)}</strong>
        </div>
        <div>
          <TrendingDown />
          <small>
            {stats.net < 0
              ? t("Extra paid offline", "दुकान पर अतिरिक्त भुगतान")
              : t("Net savings in store", "दुकान पर कुल बचत")}
          </small>
          <strong>{stats.compared ? money(Math.abs(stats.net)) : "—"}</strong>
        </div>
        <div>
          <ReceiptText />
          <small>{t("Below shelf total", "दुकान के मूल्य से कम")}</small>
          <strong>{money(stats.discounts)}</strong>
        </div>
      </div>
      <p>
        {t(
          "Net savings use the complete online estimate recorded at checkout, including split orders when available. Trips compared",
          "बचत की तुलना आपके दर्ज किए गए सबसे सस्ते पूरे ऑनलाइन कार्ट से होती है। तुलना की गई खरीदारी",
        )}{" "}
        · {stats.compared}
      </p>
    </section>
  );
}
export function ProductHistory({ name, trips, t, add, compare }) {
  const entries = purchaseSeries(trips, name);
  const recent = entries[0];
  const prices = entries.filter(
    (i) =>
      i.price != null && i.unit === recent.unit && i.amount === recent.amount,
  );
  const low = prices.reduce((m, i) => Math.min(m, i.price), Infinity);
  const max = prices.reduce((m, i) => Math.max(m, i.price), 1);
  const oldest = entries.at(-1);
  const days =
    entries.length >= 3
      ? Math.round(
          (Date.parse(recent.at) - Date.parse(oldest.at)) /
            86400000 /
            (entries.length - 1),
        )
      : 0;
  const due = days > 0 && Date.now() - Date.parse(recent.at) >= days * 86400000;
  return (
    <>
      <h3>{name}</h3>
      {due && (
        <p className="summary">
          {t(
            "Time to restock? Your average gap in days",
            "फिर से खरीदना है? औसत अंतर दिन में",
          )}{" "}
          · {days}
        </p>
      )}
      {prices.length > 0 && (
        <>
          <p>
            {t("Lowest recorded shelf price", "सबसे कम दर्ज कीमत")} · {money(low)}{" "}
            / {recent.amount} {recent.unit}
          </p>
          <div className="bars">
            {prices
              .slice(0, 8)
              .reverse()
              .map((i) => (
                <div key={i.id}>
                  <b>{money(i.price)}</b>
                  <span
                    style={{ height: Math.max(3, (i.price / max) * 76) + "px" }}
                  ></span>
                  <small>
                    {new Date(i.at).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                    })}
                  </small>
                </div>
              ))}
          </div>
          <small>
            {t(
              "Last eight recorded prices for the latest pack size, before bill discounts.",
              "नवीनतम पैक की पिछली आठ दर्ज कीमतें, बिल की छूट से पहले।",
            )}
          </small>
        </>
      )}
      {entries.map((i) => (
        <div className="line row" key={i.id}>
          <div>
            {i.store} × {i.qty}
            <small>
              {new Date(i.at).toLocaleDateString("en-IN")} · {i.amount} {i.unit}
            </small>
          </div>
          <b>{money(i.price)}</b>
        </div>
      ))}
      <button className="primary wide" onClick={add}>
        {t("Add to current list", "वर्तमान सूची में जोड़ें")}
      </button>
      <button className="secondary wide" onClick={compare}>
        {t("Compare again", "फिर से तुलना करें")}
      </button>
    </>
  );
}
