import React, { useState } from "react";
import { pushPublic } from "./push-public";
const endpoint = import.meta.env.VITE_SHOPPING_ENDPOINT;
const flag = (u) => "cz-push-" + u.uid;
export async function pushAction(user, action, fields = {}) {
  if (!endpoint?.startsWith("https://") || import.meta.env.MODE === "emulator")
    return;
  const token = await user.getIdToken();
  const r = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, ...fields }),
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
export async function stopPush(user) {
  await pushAction(user, "stop");
  localStorage.removeItem(flag(user));
}
export function BackgroundAlerts({ user, alerts, t, monitor }) {
  const [active, set] = useState(
      () => Number(localStorage.getItem(flag(user))) || 0,
    ),
    [busy, wait] = useState(false),
    [status, note] = useState("");
  if (!endpoint || import.meta.env.MODE === "emulator") return null;
  const supported =
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;
  async function start(prices) {
    wait(true);
    note("");
    try {
      if ((await Notification.requestPermission()) !== "granted") throw Error();
      const sw = await navigator.serviceWorker.ready;
      const sub =
        (await sw.pushManager.getSubscription()) ||
        (await sw.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: pushPublic,
        }));
      const { expires } = await pushAction(user, "subscribe", {
        sub: sub.toJSON(),
        targets: prices
          ? alerts.slice(0, 3).map(({ name, target }) => ({ name, target }))
          : [],
      });
      if (prices && monitor.enabled) monitor.toggle();
      localStorage.setItem(flag(user), String(expires));
      set(expires);
      note(
        prices
          ? t(
              "Daily checks and private message alerts enabled.",
              "रोज़ कीमत और निजी संदेश की सूचना चालू।",
            )
          : t(
              "Only private message alerts enabled.",
              "केवल निजी संदेश की सूचना चालू।",
            ),
      );
    } catch (e) {
      note(
        e.message === "403"
          ? t(
              "Price checks need an approved account.",
              "कीमत जाँचने के लिए स्वीकृत खाता चाहिए।",
            )
          : t(
              "Could not enable alerts. Check browser permissions.",
              "सूचनाओं की अनुमति जाँचें।",
            ),
      );
    } finally {
      wait(false);
    }
  }
  async function stop() {
    wait(true);
    try {
      await stopPush(user);
      set(0);
      note(t("Background alerts stopped.", "पृष्ठभूमि सूचनाएँ बंद।"));
    } catch {
      note(
        t(
          "Could not stop alerts. Reconnect and retry.",
          "इंटरनेट से जुड़कर फिर प्रयास करें।",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details className="family-updates">
      <summary>
        {t("Alerts when the app is closed", "ऐप बंद होने पर सूचनाएँ")}
      </summary>
      <p>
        {t(
          "Opt in for 30 days on one browser per account. Cloudflare stores your account ID, push subscription and, if selected, the first three price targets. Generic notifications may appear while signed out. Stop them here before sharing this device.",
          "एक खाते पर एक ब्राउज़र में 30 दिन। Cloudflare खाता आईडी, सूचना सदस्यता और चुने हुए पहले तीन लक्ष्य सहेजता है। साइन आउट के बाद भी सूचना आ सकती है।",
        )}
      </p>
      {active > Date.now() && (
        <p>
          {t(
            "Last registration on this device expires",
            "इस डिवाइस का पिछला पंजीकरण समाप्त होगा",
          )}{" "}
          · {new Date(active).toLocaleDateString("en-IN")}
        </p>
      )}
      {supported ? (
        <>
          <button
            className="secondary wide"
            disabled={busy}
            onClick={() => start(false)}
          >
            {t("Private messages only", "सिर्फ निजी संदेश")}
          </button>
          {!!alerts.length && (
            <>
              <p>
                {t(
                  "At 9 AM India time, up to three SerpApi searches daily. Reapply after editing targets. This replaces the previous subscription.",
                  "सुबह 9 बजे, रोज़ अधिकतम तीन खोज। लक्ष्य बदलने के बाद फिर चालू करें। पिछली सदस्यता बदलेगी।",
                )}
              </p>
              {alerts.slice(0, 3).map((w) => (
                <p key={w.name}>
                  {w.name} · ₹{w.target / 100}
                </p>
              ))}
              <button
                className="secondary wide"
                disabled={busy}
                onClick={() => start(true)}
              >
                {t(
                  "Enable messages and price alerts",
                  "संदेश और कीमत की सूचना चालू करें",
                )}
              </button>
            </>
          )}
        </>
      ) : (
        <p>
          {t(
            "Push is unavailable here. Try installing this app on your home screen.",
            "इस ब्राउज़र में सूचना उपलब्ध नहीं। होम स्क्रीन पर ऐप जोड़ें।",
          )}
        </p>
      )}
      <button className="link" disabled={busy} onClick={stop}>
        {t(
          "Stop background alerts on all devices",
          "सभी डिवाइस पर सूचनाएँ बंद करें",
        )}
      </button>
      <p role="status">{status}</p>
    </details>
  );
}
