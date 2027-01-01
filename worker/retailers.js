export const stores = ["Amazon", "Flipkart"];
export function merchant(source) {
  return stores.find((name) =>
    new RegExp("^" + name + "(?:\\.(?:in|com))?(?: India)?$", "i").test(
      source.trim(),
    ),
  );
}

// Accept a single INR price in structured result metadata only.
// Snippet text can contain instalments, unrelated offers or list prices.
export function indexedOffers(data, store) {
  const offers = new Map();
  for (const item of data.organic_results ?? []) {
    if (
      !item?.title ||
      typeof item.title !== "string" ||
      !URL.canParse(item.link)
    )
      continue;
    const url = new URL(item.link);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      continue;
    const valid =
      store === "Amazon"
        ? /^(www\.)?amazon\.in$/.test(url.hostname) &&
          /\/(dp|gp\/product)\/[a-z0-9]{10}(\/|$)/i.test(url.pathname)
        : /^(www\.)?flipkart\.com$/.test(url.hostname) &&
          /\/p\/itm[a-z0-9]+(\/|$)/i.test(url.pathname);
    if (!valid) continue;
    const fields = [
      item.extensions,
      item.rich_snippet?.top?.extensions,
      item.rich_snippet?.bottom?.extensions,
    ]
      .flat()
      .filter((x) => typeof x === "string");
    if (fields.some((x) => /out of stock|unavailable|sold out/i.test(x)))
      continue;
    const prices = new Set(
      fields
        .map((x) =>
          x
            .trim()
            .match(
              /^(?:₹|INR)\s*(\d{1,8}|\d{1,3}(?:,\d{2})*,\d{3})(?:\.(\d{1,2}))?$/i,
            ),
        )
        .filter(Boolean)
        .map((m) =>
          Math.round(
            Number(m[1].replaceAll(",", "") + "." + (m[2] || "0")) * 100,
          ),
        ),
    );
    const [price] = prices;
    if (prices.size !== 1 || !price || price > 9999999900) continue;
    offers.set(url.pathname, {
      source: store,
      title: item.title.slice(0, 200),
      url: url.href,
      price,
      indexed: true,
    });
  }
  return [...offers.values()].slice(0, 4);
}
