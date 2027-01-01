import { pushAction } from "./notifications";
import React, { useEffect, useState } from "react";
import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  deleteDoc,
} from "firebase/firestore";
export function Direct({
  user,
  db,
  room,
  uid,
  members,
  display,
  t,
  list,
  importList,
}) {
  const [peer, choose] = useState("");
  const others = members.filter((id) => id !== uid);
  if (!others.length) return null;
  return (
    <details
      className="family-updates"
      onToggle={(e) => {
        if (!e.currentTarget.open) choose("");
      }}
    >
      <summary>{t("Private messages", "निजी संदेश")}</summary>
      <label>
        {t("Choose a family member", "परिवार का सदस्य चुनें")}
        <select
          aria-label="Private recipient"
          value={others.includes(peer) ? peer : ""}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">{t("Choose recipient", "सदस्य चुनें")}</option>
          {others.map((id) => (
            <option key={id} value={id}>
              {display(id)}
            </option>
          ))}
        </select>
      </label>
      {others.includes(peer) && (
        <Thread
          key={peer}
          {...{ user, db, room, uid, peer, display, t, list, importList }}
        />
      )}
    </details>
  );
}
function Thread({ user, db, room, uid, peer, display, t, list, importList }) {
  const [messages, view] = useState({}),
    [text, write] = useState(""),
    [attach, include] = useState(false),
    [error, fail] = useState(false),
    [busy, wait] = useState(false);
  const ref = (sender) =>
    doc(
      db,
      "groups",
      room,
      "outbox",
      sender,
      "to",
      sender === uid ? peer : uid,
    );
  const parse = (s) => {
    try {
      const rows = JSON.parse(s?.body || "[]");
      return Array.isArray(rows)
        ? rows
            .slice(-10)
            .filter(
              (m) =>
                m &&
                typeof m.id === "string" &&
                typeof m.text === "string" &&
                Number.isFinite(m.at),
            )
            .map((m) => ({
              ...m,
              items: Array.isArray(m.items)
                ? m.items
                    .filter(
                      (x) =>
                        typeof x?.name === "string" &&
                        Number.isInteger(x.qty) &&
                        x.qty > 0 &&
                        x.qty <= 999,
                    )
                    .slice(0, 50)
                : [],
            }))
        : [];
    } catch {
      return [];
    }
  };
  useEffect(() => {
    const unsub = [uid, peer].map((sender) =>
      onSnapshot(
        ref(sender),
        { includeMetadataChanges: true },
        (snap) => {
          if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
          view((old) => ({ ...old, [sender]: parse(snap.data()) }));
        },
        () => {
          view({});
          fail(true);
        },
      ),
    );
    return () => unsub.forEach((f) => f());
  }, [room, uid, peer]);
  const mine = messages[uid] || [];
  async function send(e) {
    e.preventDefault();
    if (busy || (!text.trim() && !attach)) return;
    const entry = {
      id: crypto.randomUUID(),
      text: text.trim(),
      at: Date.now(),
      items: attach ? list.items.map(({ name, qty }) => ({ name, qty })) : [],
    };
    wait(true);
    fail(false);
    try {
      await runTransaction(db, async (tx) => {
        const out = ref(uid);
        const prev = parse((await tx.get(out)).data());
        const next = [...prev, entry].slice(-10);
        while (JSON.stringify(next).length > 28000 && next.length > 1)
          next.shift();
        tx.set(out, { body: JSON.stringify(next), at: serverTimestamp() });
      });
      pushAction(user, "message", { room, peer }).catch(() => {});
      write("");
      include(false);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p>
        {t(
          "Only you and the selected member can read this thread in CartZippi. Up to 10 recent messages per person.",
          "यह बातचीत सिर्फ़ आप दोनों पढ़ सकते हैं। प्रति व्यक्ति 10 हाल के संदेश।",
        )}
      </p>
      <div className="thread" aria-live="polite">
        {Object.entries(messages)
          .flatMap(([sender, rows]) => rows.map((m) => ({ ...m, sender })))
          .sort((a, b) => b.at - a.at)
          .map((m) => (
            <section key={m.sender + m.id}>
              <small>
                {display(m.sender)} · {new Date(m.at).toLocaleString("en-IN")}
              </small>
              <p>{m.text}</p>
              {!!m.items.length && (
                <>
                  <p>{m.items.map((i) => i.name + " × " + i.qty).join(", ")}</p>
                  {m.sender !== uid && (
                    <button
                      className="link"
                      onClick={() =>
                        importList(
                          {
                            name: t("From family", "परिवार से"),
                            items: m.items.map(({ name, qty }) => ({
                              name,
                              qty,
                              done: false,
                            })),
                          },
                          true,
                        )
                      }
                    >
                      {t("Merge into my list", "मेरी सूची में जोड़ें")}
                    </button>
                  )}
                </>
              )}
            </section>
          ))}
      </div>
      <form onSubmit={send}>
        <textarea
          aria-label="Private message"
          maxLength={500}
          value={text}
          onChange={(e) => write(e.target.value)}
          placeholder={t("Write a private message", "निजी संदेश लिखें")}
        />
        {!!list.items.length && list.items.length <= 50 && (
          <button
            type="button"
            className="link"
            aria-pressed={attach}
            onClick={() => include(!attach)}
          >
            {attach ? "✓ " : ""}
            {t("Attach names and quantities", "नाम और मात्रा जोड़ें")} · {list.name}{" "}
            ({list.items.length})
          </button>
        )}
        {attach && (
          <p>{list.items.map((i) => i.name + " × " + i.qty).join(", ")}</p>
        )}
        <button
          className="primary wide"
          disabled={busy || (!text.trim() && !attach)}
        >
          {t("Send to ", "भेजें · ")}
          {display(peer)}
        </button>
      </form>
      {error && (
        <p role="alert">
          {t(
            "Could not sync this thread. Check membership and connection.",
            "संदेश नहीं भेज पाए। सदस्यता और कनेक्शन जाँचें।",
          )}
        </p>
      )}
      {!!mine.length && (
        <button
          className="link"
          onClick={() => {
            if (
              confirm(
                t(
                  "Delete your sent messages for both of you?",
                  "अपने भेजे संदेश दोनों के लिए हटाएँ?",
                ),
              )
            )
              deleteDoc(ref(uid)).catch(() => fail(true));
          }}
        >
          {t("Delete my sent messages", "मेरे भेजे संदेश हटाएँ")}
        </button>
      )}
    </>
  );
}
