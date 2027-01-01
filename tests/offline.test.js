import test from "node:test";
import assert from "node:assert/strict";
import { makeKey, seal, unlock, localKey } from "../src/offline.js";
test("private offline copy requires the right passphrase and detects edits", async () => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const pass = crypto.randomUUID(),
    key = await makeKey(pass, salt);
  const data = { items: [{ name: "Private tea", qty: 2, done: true }] };
  const raw = await seal(data, key, salt);
  assert.ok(!raw.includes("Private tea"));
  assert.notEqual(raw, await seal(data, key, salt));
  assert.deepEqual((await unlock(raw, pass)).data, data);
  await assert.rejects(unlock(raw, "unrelated passphrase"));
  const changed = JSON.parse(raw);
  changed.body = "ff" + changed.body;
  await assert.rejects(unlock(JSON.stringify(changed), pass));
  assert.notEqual(
    await localKey("a@example.com"),
    await localKey("b@example.com"),
  );
});
