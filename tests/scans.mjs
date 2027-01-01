import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  mode: "emulator",
  server: { host: "127.0.0.1", port: 4173, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(30000);
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto("http://127.0.0.1:4173");
  await p.getByRole("button", { name: "New account" }).click();
  await p
    .getByLabel("Email", { exact: true })
    .fill(crypto.randomUUID() + "@example.com");
  await p.getByLabel("Password").fill(crypto.randomUUID());
  await p.getByRole("button", { name: "Create account" }).click();
  await p.getByText("Personal account").waitFor();

  for (const type of ["barcode", "receipt"]) {
    const png = await p.evaluate((type) => {
      const canvas = document.createElement("canvas");
      canvas.width = 780;
      canvas.height = 380;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 780, 380);
      ctx.fillStyle = "black";
      if (type === "receipt") {
        ctx.font = "36px monospace";
        ["STORE", "Milk  60.00", "Bread  40.00", "Grand Total 100.00"].forEach(
          (s, i) => ctx.fillText(s, 65, 75 + i * 65),
        );
      } else {
        const left = [
          "0001101",
          "0011001",
          "0010011",
          "0111101",
          "0100011",
          "0110001",
          "0101111",
          "0111011",
          "0110111",
          "0001011",
        ];
        const flip = (s) => [...s].map((c) => 1 - Number(c)).join("");
        const bits =
          "101" +
          "006381"
            .split("")
            .map((x, i) =>
              "LGLLGG"[i] === "L"
                ? left[x]
                : flip(left[x]).split("").reverse().join(""),
            )
            .join("") +
          "01010" +
          "333931"
            .split("")
            .map((x) => flip(left[x]))
            .join("") +
          "101";
        [...bits].forEach((c, i) => {
          if (c === "1") ctx.fillRect(75 + 6 * i, 30, 6, 300);
        });
      }
      return canvas.toDataURL().split(",")[1];
    }, type);
    await p
      .getByText("Scan " + type, { exact: false })
      .first()
      .click();
    await p
      .locator("input[type=file]")
      .last()
      .setInputFiles({
        name: type + ".png",
        mimeType: "image/png",
        buffer: Buffer.from(png, "base64"),
      });
    if (type === "barcode") {
      assert.equal(
        await p.locator('dialog [aria-label="Product"]').inputValue(),
        "4006381333931",
      );
    } else
      assert.equal(
        Number(await p.getByLabel("Amount actually paid").inputValue()),
        100,
      );
    if (type === "receipt") {
      await p.getByText("Review detected products (2)").click();
      await p.getByLabel("Line 1", { exact: true }).fill("Milk 1L");
      await p.getByText("Use reviewed products in a new trip").click();
      await p.getByText("Confirm purchase").click();
      await p.getByText(/Milk 1L × 1/).waitFor();
    }
    console.log("Passed " + type);
    await p.getByRole("button", { name: "Close" }).click();
  }
} finally {
  await browser.close();
  await server.close();
}
