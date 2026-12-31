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
export function baskets(items, shops, pin) {
  const rows = shops.map((s) => {
    let missing = 0,
      subtotal = 0;
    const prices = items.map((i) => {
      const p = i.offers.find((o) => o.shop === s.name && o.pin === pin)?.price;
      if (p == null) {
        missing++;
        return null;
      }
      subtotal += p * i.qty;
      return p * i.qty;
    });
    return {
      ...s,
      prices,
      missing,
      subtotal,
      total:
        !missing && items.length && subtotal >= s.min ? subtotal + s.fee : null,
    };
  });
  let best = null;
  // Exhaustively check store subsets. With minimums, a cheapest assignment can miss a feasible split.
  for (let mask = 1; mask < 1 << rows.length && items.length; mask++) {
    const selected = rows.filter((_, i) => mask & (1 << i));
    const totals = selected.map(() => 0),
      assignment = [];
    for (let k = 0; k < items.length; k++) {
      let idx = -1;
      selected.forEach((s, j) => {
        if (
          s.prices[k] != null &&
          (idx === -1 || s.prices[k] < selected[idx].prices[k])
        )
          idx = j;
      });
      if (idx === -1) break;
      totals[idx] += selected[idx].prices[k];
      assignment.push(selected[idx].name);
    }
    if (
      assignment.length !== items.length ||
      selected.some((s, i) => totals[i] < s.min)
    )
      continue;
    const total = selected.reduce((sum, s, i) => sum + s.fee + totals[i], 0);
    if (!best || best.total > total) best = { total, assignment };
  }
  return { rows, best };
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
