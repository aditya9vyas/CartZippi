const encoder = new TextEncoder();
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
const read = (s) => new Uint8Array(s.match(/../g).map((x) => parseInt(x, 16)));
export const localKey = async (email) =>
  "cz-offline-v1-" +
  hex(
    await crypto.subtle.digest(
      "SHA-256",
      encoder.encode(email.trim().toLowerCase()),
    ),
  );
export async function makeKey(pass, salt) {
  const input = await crypto.subtle.importKey(
    "raw",
    encoder.encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    input,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(data, key, salt) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(JSON.stringify(data)),
  );
  return JSON.stringify({ salt: hex(salt), iv: hex(iv), body: hex(body) });
}
export async function unlock(raw, pass) {
  const box = JSON.parse(raw),
    salt = read(box.salt),
    key = await makeKey(pass, salt);
  const data = JSON.parse(
    new TextDecoder().decode(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: read(box.iv) },
        key,
        read(box.body),
      ),
    ),
  );
  return { data, key, salt };
}
export async function clearOffline(email) {
  if (email) localStorage.removeItem(await localKey(email));
}
