export const clean = (s) => s.trim().replace(/\s+/g, " ");
export function product(raw) {
  let value = clean(raw);
  if (!/^(https?:\/\/|www\.)/i.test(value)) return value.slice(0, 140);
  try {
    const url = new URL(value.startsWith("www.") ? "https://" + value : value);
    const segments = decodeURIComponent(url.pathname)
      .split("/")
      .filter(Boolean);
    const slug = segments.find((p) => p.includes("-") && p.length > 6);
    return clean(
      (
        url.searchParams.get("q") ||
        url.searchParams.get("k") ||
        slug ||
        ""
      ).replace(/[-_]/g, " "),
    ).slice(0, 140);
  } catch {
    return "";
  }
}
export const paise = (n) => Math.round(Number(n) * 100);
export const money = (n) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(n / 100);
export const normalized = (amount, unit) =>
  amount / (["g", "ml"].includes(unit) ? 1000 : 1);
export function estimate(items, key = "price") {
  return items.length && items.every((i) => i[key] != null)
    ? items.reduce((sum, i) => sum + i[key] * i.qty, 0)
    : null;
}
// Preserve old guest lists without applying their delivery charges to a second PIN.
export function migrate(data) {
  return {
    ...data,
    lists: data.lists.map((list) =>
      list.byPin
        ? list
        : {
            ...list,
            byPin: { [data.pin || "none"]: list.shops || [] },
          },
    ),
  };
}
export function delivery(list, pin) {
  return list.byPin?.[pin || "none"] || [];
}
export function eligibleOffers(offers, shops, qty) {
  return offers
    .map((o) => {
      const shop = shops.find((s) => s.name === o.shop);
      const subtotal = o.price * qty;
      return {
        ...o,
        total: subtotal + (shop?.fee || 0),
        eligible: subtotal >= (shop?.min || 0),
      };
    })
    .filter((o) => o.eligible)
    .sort((a, b) => a.total - b.total);
}
export function baskets(items, shops, pin) {
  const rows = shops.map((s) => {
    const prices = items.map((i) => {
      const p = i.offers.find((o) => o.shop === s.name && o.pin === pin)?.price;
      return p == null ? null : p * i.qty;
    });
    const subtotal = prices.reduce((a, p) => a + (p ?? 0), 0);
    const missing = prices.filter((p) => p == null).length;
    return {
      ...s,
      prices,
      missing,
      subtotal,
      total:
        !missing && items.length && subtotal >= s.min ? subtotal + s.fee : null,
    };
  });
  const result = { rows, best: null, limited: false };
  if (!items.length) return result;
  // Select whole lines. Each store charges one fee and must meet its own minimum.
  // Enumerate subsets first so the time limit never prevents checking single-store orders.
  let remaining = 60000;
  for (let mask = 1; mask < 1 << rows.length; mask++) {
    const selected = rows.filter((_, i) => mask & (1 << i));
    if (
      selected.length > items.length ||
      selected.some((s) => s.subtotal < s.min)
    )
      continue;
    const fees = selected.reduce((a, s) => a + s.fee, 0);
    const choices = items.map((_, i) =>
      selected
        .map((s, j) => ({ j, price: s.prices[i] }))
        .filter((x) => x.price != null)
        .sort((a, b) => a.price - b.price),
    );
    if (choices.some((c) => !c.length)) continue;
    const totals = selected.map(() => 0),
      order = choices.map((c) => c[0]);
    for (const x of order) totals[x.j] += x.price;
    const base = fees + totals.reduce((a, b) => a + b, 0);
    const record = (cost) => {
      if (!result.best || cost < result.best.total)
        result.best = {
          total: cost,
          assignment: order.map((x) => selected[x.j].name),
        };
    };
    if (base >= (result.best?.total ?? Infinity)) continue;
    if (selected.every((s, j) => totals[j] >= s.min)) {
      record(base);
      continue;
    }
    // A slightly more expensive product can unlock an otherwise ineligible order.
    if (items.length > 200) {
      result.limited = true;
      continue;
    }
    const available = selected.map((s) => s.subtotal);
    totals.fill(0);
    function search(k, cost) {
      if (cost >= (result.best?.total ?? Infinity)) return;
      if (--remaining < 0) {
        result.limited = true;
        return;
      }
      if (selected.some((s, j) => totals[j] + available[j] < s.min)) return;
      if (k === items.length) {
        record(cost);
        return;
      }
      for (const x of choices[k]) available[x.j] -= x.price;
      for (const x of choices[k]) {
        order[k] = x;
        totals[x.j] += x.price;
        search(k + 1, cost + x.price - choices[k][0].price);
        totals[x.j] -= x.price;
        if (remaining < 0) break;
      }
      for (const x of choices[k]) available[x.j] += x.price;
    }
    search(0, base);
  }
  return result;
}
export function receipt(text) {
  const lines = text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const totals = lines.filter((l) =>
    /^(grand total|net amount|total\b|amount payable|net payable)/i.test(l),
  );
  const amounts = totals
    .at(-1)
    ?.replaceAll(",", "")
    .match(/\d+(?:\.\d{1,2})?/g);
  return amounts?.at(-1) || "";
}

// A second copy of an incoming checklist should not double the groceries.
export function mergeChecklist(current, incoming, makeItem) {
  const merged = new Map(current.map((i) => [clean(i.name).toLowerCase(), i]));
  for (const entry of incoming) {
    const key = clean(entry.name).toLowerCase();
    const existing = merged.get(key);
    if (!existing)
      merged.set(key, {
        ...makeItem(clean(entry.name)),
        qty: entry.qty,
        done: entry.done,
      });
    else if (existing.qty < entry.qty)
      merged.set(key, { ...existing, qty: entry.qty, done: false });
  }
  return [...merged.values()];
}

export function purchaseSeries(history, name) {
  const matches = [];
  for (const trip of history) {
    const i = trip.items.find(
      (entry) => entry.name.toLowerCase() === name.toLowerCase(),
    );
    if (i)
      matches.push({
        id: trip.id,
        at: trip.at,
        store: trip.store,
        qty: i.qty,
        price: i.price,
        unit: i.unit,
        amount: i.amount,
      });
  }
  return matches;
}

export function savings(trips) {
  const compared = trips.filter((r) => r.online != null);
  return {
    spent: trips.reduce((s, r) => s + r.paid, 0),
    compared: compared.length,
    net: compared.reduce((s, r) => s + r.online - r.paid, 0),
    discounts: trips.reduce(
      (s, r) => s + (r.shelf == null ? 0 : Math.max(0, r.shelf - r.paid)),
      0,
    ),
  };
}

// OCR produces candidates, never confirmed purchases. Only accept lines ending in a decimal amount.
export function receiptRows(text) {
  const result = [];
  for (const raw of text.split("\n")) {
    const line = clean(raw);
    if (
      /^(grand total|net amount|amount payable|net payable|total\s*[:₹\d])/i.test(
        line,
      )
    )
      break;
    if (
      /\b(subtotal|total|gst|cgst|sgst|igst|discount|savings?|tax|cash|paid|balance|round|payment|change|invoice|phone|card|upi|mobile|pin|address|bill|date|amount|return|refund)\b/i.test(
        line,
      )
    )
      continue;
    const m = line.match(/^(.+?)\s+(?:₹|Rs\.?\s*)?([\d,]+\.\d{2})$/i);
    if (!m || !/[a-z]/i.test(m[1]) || m[1].length > 140) continue;
    const value = Number(m[2].replaceAll(",", ""));
    if (!Number.isFinite(value) || value > 99999999) continue;
    result.push({ name: m[1], amount: value.toFixed(2) });
    if (result.length >= 100) break;
  }
  return result;
}
