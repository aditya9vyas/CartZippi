import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(20000);
  await p.goto("https://cartzippi-aditya9vyas.web.app");
  await p.getByRole("button", { name: "Account", exact: true }).click();
  const [popup] = await Promise.all([
    p.waitForEvent("popup"),
    p.getByRole("button", { name: "Continue with Google" }).click(),
  ]);
  await popup.waitForURL("https://accounts.google.com/**", { timeout: 20000 });
  assert(!new URL(popup.url()).pathname.includes("error"));
  await popup
    .getByText("Email or phone", { exact: true })
    .first()
    .waitFor({ timeout: 15000 });
  console.log(
    "Google sign-in reached the account prompt. No credentials entered.",
  );
} finally {
  await browser.close();
}
