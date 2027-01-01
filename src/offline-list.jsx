import React, { useState, useEffect, useRef } from "react";
import { localKey, makeKey, seal, unlock } from "./offline";
export function OfflineList({ t, user, list, restore }) {
  const [session, show] = useState(null),
    [message, note] = useState(""),
    [busy, wait] = useState(false);
  const lockId = useRef(0);
  function lock() {
    lockId.current++;
    show(null);
    note("");
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) lock();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", lock);
    return () => {
      lockId.current++;
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", lock);
    };
  }, []);
  async function access(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      pass = f.get("pass"),
      create = e.nativeEvent.submitter?.value === "create";
    const id = lockId.current;
    wait(true);
    note("");
    e.currentTarget.reset();
    try {
      const slot = await localKey(user?.email || f.get("email"));
      const raw = localStorage.getItem(slot);
      if (create) {
        if (pass !== f.get("repeat"))
          return note(t("Passphrases differ", "पासफ़्रेज़ अलग हैं"));
        if (
          raw &&
          !confirm(
            t(
              "Replace the offline copy, including any unsynced edits?",
              "ऑफ़लाइन कॉपी और उसके बदलाव बदलें?",
            ),
          )
        )
          return;
        const data = {
          owner: user.uid,
          name: list.name,
          items: list.items.map(({ name, qty, done }) => ({ name, qty, done })),
        };
        const salt = crypto.getRandomValues(new Uint8Array(16)),
          key = await makeKey(pass, salt);
        const saved = await seal(data, key, salt);
        if (id !== lockId.current) return;
        localStorage.setItem(slot, saved);
        note(
          t(
            "Offline copy saved. Open it from the sign-in screen.",
            "ऑफ़लाइन कॉपी सहेजी गई। साइन इन स्क्रीन से खोलें।",
          ),
        );
      } else {
        const unlocked = await unlock(raw, pass);
        if (user && unlocked.data.owner !== user.uid) throw Error();
        if (id === lockId.current) show({ ...unlocked, slot, raw });
      }
    } catch {
      note(
        create
          ? t("Could not save on this device.", "इस डिवाइस पर सहेज नहीं पाए।")
          : t(
              "Check your email and offline passphrase or save a copy first.",
              "ईमेल और पासफ़्रेज़ जाँचें या पहले कॉपी सहेजें।",
            ),
      );
    } finally {
      wait(false);
    }
  }
  async function update(items) {
    const id = lockId.current;
    wait(true);
    try {
      const data = { ...session.data, items },
        raw = await seal(data, session.key, session.salt);
      if (localStorage.getItem(session.slot) !== session.raw) throw Error();
      localStorage.setItem(session.slot, raw);
      if (lockId.current === id) show({ ...session, data, raw });
    } catch {
      note(
        t(
          "Could not save. Lock and reopen the latest copy.",
          "सहेजा नहीं गया। लॉक करके फिर खोलें।",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="family-updates"
      onToggle={(e) => {
        if (!e.currentTarget.open) lock();
      }}
    >
      <summary>{t("Offline checklist", "ऑफ़लाइन सूची")}</summary>
      <p>
        {t(
          "One locked copy per account on this device. Only names, quantities and ticks. Edits stay here until you import a new list after sign-in.",
          "इस डिवाइस पर एक सुरक्षित कॉपी। सिर्फ नाम, मात्रा और निशान। साइन इन करके नई सूची के रूप में जोड़ें।",
        )}
      </p>
      {!session ? (
        <form onSubmit={access}>
          {!user && (
            <label>
              {t("Account email", "खाते का ईमेल")}
              <input type="email" name="email" required autoComplete="off" />
            </label>
          )}
          <label>
            {t(
              "Offline passphrase · 12+ characters",
              "ऑफ़लाइन पासफ़्रेज़ · कम से कम 12 अक्षर",
            )}
            <input
              type="password"
              name="pass"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={128}
            />
          </label>
          <button value="open" disabled={busy} className="secondary wide">
            {t("Unlock offline copy", "ऑफ़लाइन कॉपी खोलें")}
          </button>
          {user && (
            <>
              <p>
                {t(
                  "Choose a separate passphrase. A forgotten passphrase cannot be recovered.",
                  "अलग पासफ़्रेज़ रखें। भूलने पर इसे वापस नहीं पा सकते।",
                )}
              </p>
              <label>
                {t("Repeat to save a new copy", "नई कॉपी के लिए फिर लिखें")}
                <input
                  type="password"
                  name="repeat"
                  autoComplete="new-password"
                  maxLength={128}
                />
              </label>
              <button
                className="primary wide"
                value="create"
                disabled={busy || !list.items.length}
              >
                {t("Save offline", "ऑफ़लाइन सहेजें")} · {list.name}
              </button>
            </>
          )}
        </form>
      ) : (
        <>
          <h3>{session.data.name}</h3>
          {session.data.items.map((i, k) => (
            <button
              className="line row wide"
              key={k}
              disabled={busy}
              aria-pressed={i.done}
              onClick={() =>
                update(
                  session.data.items.map((x, j) =>
                    j === k ? { ...x, done: !x.done } : x,
                  ),
                )
              }
            >
              {i.done ? "☑" : "☐"} {i.name} × {i.qty}
            </button>
          ))}
          {user && (
            <button
              className="primary wide"
              disabled={busy}
              onClick={() => restore(session.data)}
            >
              {t("Import as separate list", "अलग सूची बनाएँ")}
            </button>
          )}
          <button className="secondary wide" onClick={lock}>
            {t("Lock checklist", "सूची लॉक करें")}
          </button>
          <button
            className="link"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  t("Delete this device copy?", "इस डिवाइस की कॉपी हटाएँ?"),
                ) &&
                localStorage.getItem(session.slot) === session.raw
              ) {
                localStorage.removeItem(session.slot);
                lock();
              }
            }}
          >
            {t("Delete offline copy", "ऑफ़लाइन कॉपी हटाएँ")}
          </button>
        </>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
