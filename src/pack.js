// Keep individual size and count separate. A 2 × 500 ml offer isn't a 1 L bottle.
export function parsePack(title) {
  const s = title
    .toLowerCase()
    .replace(/×/g, "x")
    .replace(/(\d),(?=\d{3}\b)/g, "$1");
  const measures = [
    ...s.matchAll(
      /(?:^|[^\d.])(\d+(?:\.\d+)?)\s*(kilograms?|kgs?|grams?|gms?|g|millilit(?:res?|ers?)|ml|lit(?:res?|ers?)|ltr?s?|l)(?=\b|x\s*\d)/g,
    ),
  ];
  const counts = [
    ...s.matchAll(
      /\b(?:pack|set|box)\s+of\s+(\d+)\b|\b(\d+)\s*[- ]?\s*(?:pcs?|pieces?|pens?|packs?|units?|count)\b|\b(\d+)\s*x\s*(?=\d+\s*(?:kg|g|ml|l)\b)|(?:ml|kg|g|l)\s*x\s*(\d+)\b/g,
    ),
  ].map((m) => Number(m.slice(1).find(Boolean)));
  if (new Set(counts).size > 1 || measures.length > 1 || s.includes("+"))
    return { ambiguous: true };
  const count = counts[0];
  if (!measures.length) return { count };
  const [, n, u] = measures[0];
  const unit = u.startsWith("k")
    ? "kg"
    : u.startsWith("g")
      ? "g"
      : u.startsWith("m")
        ? "ml"
        : "L";
  return { count, unit, amount: Number(n) };
}
function base(p) {
  return [
    p.unit === "kg" || p.unit === "g" ? "weight" : "volume",
    Math.round(
      p.amount * (p.unit === "kg" || p.unit === "L" ? 1000 : 1) * 1000,
    ),
  ];
}
export function packMatch(query, title, size, unit) {
  const wanted = parsePack(query),
    offer = parsePack(title);
  if (offer.ambiguous || wanted.ambiguous || !(size > 0)) return "unknown";
  const measure = unit === "item" ? wanted : { unit, amount: size };
  const count = unit === "item" && size > 1 ? Number(size) : wanted.count || 1;
  if (offer.count && offer.count !== count) return "different";
  if (measure.unit && offer.unit) {
    const [kind, a] = base(measure),
      [other, b] = base(offer);
    if (kind !== other || a !== b) return "different";
    if (count === 1 || offer.count === count) return "same";
  }
  if (!measure.unit && !offer.unit && offer.count === count) return "same";
  return "unknown";
}
export function rankOffers(rows, query, size, unit) {
  const order = { same: 0, unknown: 1, different: 2 };
  return rows
    .map((row) => ({ ...row, match: packMatch(query, row.title, size, unit) }))
    .sort((a, b) => order[a.match] - order[b.match] || a.price - b.price);
}
export function targetCandidate(query, row, target) {
  const words = (s) =>
    s
      .toLowerCase()
      .match(/[\p{L}\p{M}]+/gu)
      ?.filter(
        (w) => !["g", "gm", "kg", "l", "ml", "ltr", "pack", "of"].includes(w),
      ) || [];
  const tokens = words(query);
  const title = new Set(words(row.title));
  return (
    row.price <= target &&
    row.match !== "different" &&
    tokens.length > 0 &&
    tokens.every((w) => title.has(w))
  );
}
