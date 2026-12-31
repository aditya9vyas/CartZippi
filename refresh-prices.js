import { writeFile } from "node:fs/promises";
const code = "8901765126122",
  url =
    "https://www.900cart.com/shop/ix2502990-hauser-germany-xo-ball-pen-blue-4386";
async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Error("Store unavailable " + response.status);
  return response.text();
}
const [html, raw] = await Promise.all([
  read(url),
  read(
    "https://topperskit.com/search/suggest.json?q=" +
      code +
      "&resources%5Btype%5D=product",
  ),
]);
const entry = JSON.parse(
  html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
)["@graph"].find(
  (p) => p.gtin === code && p.name === "Hauser Germany XO Ball Pen Blue",
);
if (!entry || entry.offers.priceCurrency !== "INR")
  throw Error("Listing changed");
const offers = [];
if (entry.offers.availability === "https://schema.org/InStock")
  offers.push({
    shop: "900cart",
    color: "Blue",
    pack: 1,
    price: Math.round(entry.offers.price * 100),
    url,
  });
for (const p of JSON.parse(raw).resources.results.products) {
  const color = p.title.match(
    /^\(5 Pcs\.\) Hauser XO Ball Pen – (Blue|Red|Black)$/,
  )?.[1];
  if (
    color &&
    p.available &&
    p.body.includes("Pack Quantity: 5 Pens") &&
    /^\/products\/[a-z0-9-]+\?/.test(p.url)
  )
    offers.push({
      shop: "Topperskit",
      color,
      pack: 5,
      price: Math.round(Number(p.price) * 100),
      url: "https://topperskit.com" + p.url.split("?")[0],
    });
}
if (offers.some((o) => !Number.isSafeInteger(o.price) || o.price <= 0))
  throw Error("Invalid price");
await writeFile(
  "src/prices.json",
  JSON.stringify({ code, at: Date.now(), offers }, null, 2) + "\n",
);
console.log(offers.length, "offers refreshed");
