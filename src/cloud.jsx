import React, { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  browserSessionPersistence,
  setPersistence,
  signInWithPopup,
  GoogleAuthProvider,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  arrayUnion,
  writeBatch,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  runTransaction,
  deleteDoc,
  arrayRemove,
  Timestamp,
} from "firebase/firestore";
import { Share2, Copy, Plus } from "lucide-react";
const testing = import.meta.env.DEV && import.meta.env.MODE === "emulator";
const cfg = testing
  ? JSON.stringify({
      projectId: "demo-cartzippi",
      apiKey: "demo-cartzippi",
      authDomain: "localhost",
    })
  : import.meta.env.VITE_FIREBASE;
const app = cfg && initializeApp(JSON.parse(cfg)),
  db = app && getFirestore(app),
  auth = app && getAuth(app);
if (testing) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
const ready = auth && setPersistence(auth, browserSessionPersistence);
const profile = (u) => doc(db, "private", u.uid);
export const save = (u, data) => setDoc(profile(u), { data });
export function connect(load, toast) {
  if (!auth || (!testing && import.meta.env.VITE_AUTH !== "enabled")) return;
  return onAuthStateChanged(auth, async (u) => {
    if (!u) {
      load(null);
      return;
    }
    try {
      const r = await getDoc(profile(u));
      if (auth.currentUser?.uid === u.uid) load(u, r.data()?.data);
    } catch {
      toast("Could not load account. Using guest mode.");
      await signOut(auth);
    }
  });
}
export function Account({ user, t }) {
  const [err, error] = useState(""),
    [signup, mode] = useState(false);
  async function login(fn) {
    error("");
    try {
      await ready;
      await fn();
    } catch (e) {
      error(
        t(
          "Sign-in unavailable. Check your details or use guest mode.",
          "साइन इन नहीं हुआ। अतिथि मोड इस्तेमाल करें।",
        ) +
          " " +
          (e.code || ""),
      );
    }
  }
  if (user)
    return (
      <>
        <p>{user.email}</p>
        <button className="secondary" onClick={() => signOut(auth)}>
          {t("Sign out", "साइन आउट")}
        </button>
      </>
    );
  if (!app || (!testing && import.meta.env.VITE_AUTH !== "enabled"))
    return (
      <p>
        {t(
          "Guest mode · Account sync is not connected yet.",
          "अतिथि मोड · खाता सिंक अभी उपलब्ध नहीं है।",
        )}
      </p>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        login(() =>
          (signup
            ? createUserWithEmailAndPassword
            : signInWithEmailAndPassword)(
            auth,
            f.get("email"),
            f.get("password"),
          ),
        );
      }}
    >
      <label>
        Email
        <input name="email" type="email" required />
      </label>
      <label>
        {t("Password", "पासवर्ड")}
        <input minLength="8" name="password" type="password" required />
      </label>
      <button className="primary wide">
        {signup ? t("Create account", "खाता बनाएँ") : t("Sign in", "साइन इन")}
      </button>
      <button type="button" className="link" onClick={() => mode(!signup)}>
        {signup
          ? t("Existing account", "पहले से खाता है")
          : t("New account", "नया खाता")}
      </button>
      {import.meta.env.VITE_GOOGLE === "enabled" && (
        <button
          type="button"
          className="secondary wide"
          onClick={() =>
            login(() => signInWithPopup(auth, new GoogleAuthProvider()))
          }
        >
          Google
        </button>
      )}
      {err && <p>{err}</p>}
    </form>
  );
}
const uuid = () => crypto.randomUUID();
export function Family({ user, l, t, toast, open, importList }) {
  const [room, select] = useState(""),
    [data, view] = useState(null),
    [code, setCode] = useState(""),
    [notice, setNotice] = useState("");
  const group = (k) => doc(db, "groups", k);
  const issue = (e) => setNotice(e.message || "Could not connect");
  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(db, "links", user.uid),
      { includeMetadataChanges: true },
      (s) => {
        if (s.metadata.hasPendingWrites || s.metadata.fromCache) return;
        select(s.data()?.room || "");
      },
      issue,
    );
  }, [user]);
  useEffect(() => {
    setCode("");
    view(null);
    setNotice("");
    if (!room || !user) return;
    return onSnapshot(
      group(room),
      (s) => {
        const roomData = s.data();
        if (!roomData) return view(null);
        const items = roomData.items
          .filter(
            (i) =>
              i &&
              typeof i.name === "string" &&
              typeof i.id === "string" &&
              Number.isInteger(i.qty) &&
              i.qty > 0 &&
              i.qty < 1000,
          )
          .map((i) => ({
            ...i,
            note: typeof i.note === "string" ? i.note : "",
            done: !!i.done,
          }));
        view({ ...roomData, items });
      },
      () => {
        view(null);
        setNotice("This shared list is no longer available.");
      },
    );
  }, [room, user]);
  const payload = l.items.map(({ name, qty }) => ({
    name,
    qty,
    done: false,
    id: uuid(),
    note: "",
  }));
  const text =
    l.name +
    "\n" +
    payload.map((i) => "☐ " + i.name + " × " + i.qty).join("\n");
  async function share() {
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast(t("Copied list", "सूची कॉपी हुई"));
      }
    } catch (e) {
      if (e.name !== "AbortError") issue(e);
    }
  }
  async function create() {
    const k = uuid();
    const batch = writeBatch(db);
    batch.set(group(k), {
      owner: user.uid,
      members: [user.uid],
      name: l.name,
      items: payload,
    });
    batch.set(doc(db, "links", user.uid), { room: k });
    await batch.commit();
  }
  async function invite() {
    const key = uuid();
    await setDoc(doc(db, "invites", key), {
      room,
      owner: user.uid,
      expires: Timestamp.fromMillis(Date.now() + 86400000),
    });
    setCode(key);
  }
  async function join(token) {
    const inv = doc(db, "invites", token.trim());
    await runTransaction(db, async (tx) => {
      const r = (await tx.get(inv)).data();
      if (!r) throw Error("Invalid invite");

      tx.update(group(r.room), {
        members: arrayUnion(user.uid),
        invite: token.trim(),
      });
      tx.delete(inv);
      tx.set(doc(db, "links", user.uid), { room: r.room });
    });
  }
  async function modify(fn) {
    await runTransaction(db, async (tx) => {
      const ref = group(room),
        snap = await tx.get(ref);
      tx.update(ref, { items: fn(snap.data().items) });
    });
  }
  return (
    <div className="grid">
      <article>
        <h1>{t("Family hub", "परिवार")}</h1>
        <h3>{l.name}</h3>
        <p>
          {t(
            "Send names and quantities only. A sent copy does not update automatically.",
            "केवल नाम और संख्या भेजें। भेजी गई कॉपी अपने आप नहीं बदलती।",
          )}
        </p>
        <textarea value={text} readOnly />
        <button
          disabled={!payload.length}
          className="primary wide"
          onClick={share}
        >
          <Share2 />
          {navigator.share
            ? t("Send checklist", "सूची भेजें")
            : t("Copy checklist", "सूची कॉपी करें")}
        </button>
        <h3>{t("Receive a list", "सूची लें")}</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const [name, ...lines] = e.target.elements.copy.value
              .trim()
              .split("\n");
            const items = lines
              .slice(0, 200)
              .map((s) => {
                const [label, qty] = s.replace(/^☐ /, "").split(" × ");
                return {
                  name: label.slice(0, 140),
                  qty: Math.max(1, Math.min(999, parseInt(qty) || 1)),
                  done: false,
                };
              })
              .filter((i) => i.name);
            if (!items.length)
              return toast(
                t(
                  "Paste the full checklist with its title.",
                  "शीर्षक सहित पूरी सूची डालें।",
                ),
              );
            importList(
              { name: name.slice(0, 60), items },
              e.nativeEvent.submitter?.value === "merge",
            );
          }}
        >
          <textarea
            name="copy"
            maxLength="30000"
            required
            placeholder={t(
              "Paste a CartZippi checklist here",
              "सूची यहाँ पेस्ट करें",
            )}
          />
          <button className="secondary wide">
            {t("Import as new list", "नई सूची बनाएँ")}
          </button>
          <button className="primary wide" value="merge">
            {t("Merge into ", "इसमें जोड़ें — ")}
            {l.name}
          </button>
          <small>
            {t(
              "For matching items we keep the higher quantity and your prices.",
              "समान सामान में ज़्यादा मात्रा और आपके दाम रखे जाते हैं।",
            )}
          </small>
        </form>
      </article>
      <article>
        <h2>{t("Live family list", "लाइव परिवार सूची")}</h2>
        {notice && <p>{notice}</p>}
        {!user ? (
          <>
            <p>
              {t(
                "Live updates need an account. Guests can send or import a copy.",
                "लाइव अपडेट के लिए खाता चाहिए। अतिथि सूची भेज या ले सकते हैं।",
              )}
            </p>
            <button className="secondary" onClick={() => open("account")}>
              {t("Account settings", "खाता सेटिंग्स")}
            </button>
          </>
        ) : !data ? (
          <>
            <button
              className="primary wide"
              onClick={() => create().catch(issue)}
            >
              {t("Start sharing this list", "सूची साझा करें")}
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                join(e.target.elements.token.value).catch(issue);
              }}
            >
              <input
                name="token"
                required
                pattern={"[a-f0-9\\-]{36}"}
                placeholder="Invitation code"
              />
              <button className="secondary wide">{t("Join", "जुड़ें")}</button>
            </form>
          </>
        ) : (
          <>
            <h3>{data.name}</h3>
            <p>
              {data.items.filter((i) => i.done).length} / {data.items.length}{" "}
              {t("collected", "लिए गए")} · {data.members.length}{" "}
              {t("members", "सदस्य")}
            </p>
            <progress
              max={data.items.length || 1}
              value={data.items.filter((i) => i.done).length}
            />
            <button
              className="secondary wide"
              disabled={!payload.length}
              onClick={() =>
                modify((items) => {
                  const fresh = payload.filter(
                    (n) =>
                      !items.some(
                        (x) => x.name.toLowerCase() === n.name.toLowerCase(),
                      ),
                  );
                  return [...items, ...fresh];
                }).catch(issue)
              }
            >
              {t("Add new items from ", "नया सामान जोड़ें — ")}
              {l.name}
            </button>
            {data.items.map((i) => (
              <div key={i.id}>
                <div className="line">
                  <button
                    className="grow start"
                    onClick={() =>
                      modify((items) =>
                        items.map((x) =>
                          x.id === i.id ? { ...x, done: !x.done } : x,
                        ),
                      ).catch(issue)
                    }
                  >
                    {i.done ? "✅" : "☐"} {String(i.name)} × {Number(i.qty)}
                  </button>
                  <button
                    onClick={() => {
                      const note = prompt(
                        "Item note or replacement suggestion",
                        i.note,
                      );
                      if (note != null)
                        modify((items) =>
                          items.map((x) =>
                            x.id === i.id
                              ? { ...x, note: note.slice(0, 300) }
                              : x,
                          ),
                        ).catch(issue);
                    }}
                  >
                    {t("Note", "संदेश")}
                  </button>
                </div>
                <small>{String(i.note || "")}</small>
              </div>
            ))}
            <form
              className="add"
              onSubmit={(e) => {
                e.preventDefault();
                const name = e.target.elements.title.value.trim();
                if (name)
                  modify((items) => [
                    ...items,
                    { id: uuid(), name, qty: 1, done: false, note: "" },
                  ]).catch(issue);
                e.target.reset();
              }}
            >
              <input
                name="title"
                maxLength="140"
                required
                placeholder={t("Add item", "सामान जोड़ें")}
              />
              <button>
                <Plus />
              </button>
            </form>
            <button className="secondary wide" onClick={() => importList(data)}>
              {t("Copy to personal lists", "निजी कॉपी बनाएँ")}
            </button>
            <button
              className="secondary wide"
              onClick={() => importList(data, true)}
            >
              {t("Merge into ", "इसमें जोड़ें — ")}
              {l.name}
            </button>
            {user.uid === data.owner ? (
              <>
                <button
                  className="primary wide"
                  onClick={() => invite().catch(issue)}
                >
                  {t("Invite member", "सदस्य आमंत्रित करें")}
                </button>
                {code && (
                  <div className="summary">
                    <small>
                      {t(
                        "Single use · Expires in 24 hours",
                        "एक बार · 24 घंटे में समाप्त",
                      )}
                    </small>
                    <code>{code}</code>
                    <button
                      className="link wide"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(code);
                          toast(t("Copied", "कॉपी हुआ"));
                        } catch {
                          issue(Error("Select and copy the invitation code"));
                        }
                      }}
                    >
                      <Copy />
                      {t("Copy invitation", "निमंत्रण कॉपी करें")}
                    </button>
                    <button
                      className="link wide"
                      onClick={async () => {
                        try {
                          await deleteDoc(doc(db, "invites", code));
                          setCode("");
                        } catch {
                          issue(Error("Code unavailable or already used"));
                        }
                      }}
                    >
                      {t("Revoke invitation", "निमंत्रण रद्द करें")}
                    </button>
                  </div>
                )}
                <button
                  className="danger wide"
                  onClick={async () => {
                    if (
                      !confirm(
                        t(
                          "End sharing and remove this live list for everyone?",
                          "सभी के लिए लाइव सूची हटाएँ?",
                        ),
                      )
                    )
                      return;
                    const batch = writeBatch(db);
                    batch.delete(group(room));
                    batch.delete(doc(db, "links", user.uid));
                    await batch.commit().catch(issue);
                  }}
                >
                  {t("End sharing", "साझा करना बंद करें")}
                </button>
                {data.members
                  .filter((m) => m !== user.uid)
                  .map((m) => (
                    <button
                      key={m}
                      className="danger wide"
                      onClick={() =>
                        updateDoc(group(room), {
                          members: arrayRemove(m),
                        }).catch(issue)
                      }
                    >
                      Remove {m.slice(-6)}
                    </button>
                  ))}
              </>
            ) : (
              <button
                className="danger wide"
                onClick={async () => {
                  await updateDoc(group(room), {
                    members: arrayRemove(user.uid),
                  });
                  await deleteDoc(doc(db, "links", user.uid));
                }}
              >
                Leave
              </button>
            )}
          </>
        )}
      </article>
    </div>
  );
}
