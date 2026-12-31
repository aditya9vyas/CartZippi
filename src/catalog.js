import snapshot from "./prices.json" with { type: "json" };
export const pen = "Hauser Germany XO Ball Pen";
export const identify = (name) =>
  name === snapshot.code ||
  /^hauser (?:germany )?xo(?: ball)?(?: pen)?$/i.test(name)
    ? pen
    : name;
export function prices(name, unit, size) {
  if (identify(name) !== pen || unit !== "item") return [];
  return snapshot.offers
    .filter((o) => o.pack === Number(size))
    .map((o) => ({ ...o, at: snapshot.at }))
    .sort((a, b) => a.price - b.price);
}
export async function resolveCode(code, signal) {
  const sources = ["openproductsfacts", "openfoodfacts", "openbeautyfacts"];
  return Promise.any(
    sources.map(async (site) => {
      const host = "https://world." + site + ".org";
      const response = await fetch(
        host +
          "/api/v2/product/" +
          code +
          ".json?fields=brands,product_name,product_name_en,quantity",
        { signal, credentials: "omit", referrerPolicy: "no-referrer" },
      );
      if (!response.ok) throw Error();
      const p = (await response.json()).product;
      const title = p?.product_name_en || p?.product_name;
      if (typeof title !== "string" || !title.trim()) throw Error();
      return {
        title: [p.brands, title, p.quantity]
          .filter((x) => typeof x === "string" && x.trim())
          .join(" ")
          .slice(0, 140),
        url: host + "/product/" + code,
        site,
      };
    }),
  );
}
