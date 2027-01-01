import { stopPush } from "./notifications";
import { clearOffline } from "./offline";
import { Direct } from "./direct";
import { FamilyUpdate } from "./family-update";
import { FamilyItem } from "./family-item";
import React, { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  sendPasswordResetEmail,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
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
  serverTimestamp,
  deleteField,
  connectFirestoreEmulator,
  arrayUnion,
  FieldPath,
  writeBatch,
  doc,
  getDocFromServer,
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
function clearThreads(batch, room, members, leaving) {
  for (const sender of members)
    for (const peer of members) {
      if (
        sender === peer ||
        (leaving && sender !== leaving && peer !== leaving)
      )
        continue;
      batch.delete(doc(db, "groups", room, "outbox", sender, "to", peer));
    }
}
const profile = (u) => doc(db, "private", u.uid);
// Each login has its own queue. Reject stale edits instead of overwriting another device.
const sessions = new WeakMap();
export async function save(u, data) {
  const s = sessions.get(u);
  if (!s) throw Error("missing session");
  const write = async () => {
    if (auth.currentUser !== u) throw Error("changed session");
    const next = crypto.randomUUID();
    await runTransaction(db, async (tx) => {
      const ref = profile(u);
      const previous = await tx.get(ref);
      if ((previous.data()?.revision ?? null) !== s.revision)
        throw Error("conflict");
      tx.set(ref, { data, revision: next });
    });
    s.revision = next;
  };
  const pending = s.queue.then(write, write);
  s.queue = pending;
  await pending;
}
export function connect(load, toast) {
  if (!auth || (!testing && import.meta.env.VITE_AUTH !== "enabled")) {
    load(null);
    return;
  }
  return onAuthStateChanged(auth, async (u) => {
    if (!u) {
      load(null);
      return;
    }
    try {
      const r = await getDocFromServer(profile(u));
      if (auth.currentUser === u) {
        sessions.set(u, {
          queue: Promise.resolve(),
          revision: r.data()?.revision ?? null,
        });
        load(u, r.data()?.data);
      }
    } catch {
      toast("Could not load account.");
      if (auth.currentUser === u) await signOut(auth);
    }
  });
}
export function Account({ user, t, saving, syncError, retry }) {
  const [message, note] = useState(""),
    [signup, mode] = useState(false),
    [busy, pending] = useState(false),
    [remove, confirmRemoval] = useState(false);
  async function run(fn) {
    if (busy) return;
    pending(true);
    note("");
    try {
      await ready;
      await fn();
    } catch (e) {
      const errors = {
        "auth/invalid-credential": t(
          "Check your email and password.",
          "ईमेल और पासवर्ड जाँचें।",
        ),
        "auth/email-already-in-use": t(
          "Try signing in with this address.",
          "इस ईमेल से साइन इन करें।",
        ),
        "auth/network-request-failed": t(
          "Check your internet connection.",
          "इंटरनेट जाँचें।",
        ),
        "auth/popup-blocked": t(
          "Allow pop-ups to sign in with Google.",
          "Google के लिए पॉप-अप की अनुमति दें।",
        ),
        "auth/too-many-requests": t(
          "Too many attempts. Try later.",
          "कुछ देर बाद फिर कोशिश करें।",
        ),
        "auth/popup-closed-by-user": t(
          "Google sign-in cancelled.",
          "Google साइन इन रद्द हुआ।",
        ),
        "auth/requires-recent-login": t(
          "Sign in again to delete this account.",
          "खाता हटाने के लिए फिर साइन इन करें।",
        ),
      };
      note(
        errors[e.code] || t("Could not finish. Try again.", "फिर से प्रयास करें।"),
      );
    } finally {
      pending(false);
    }
  }
  const alert = message && <p role="status">{message}</p>;
  if (user) {
    const google = user.providerData.some((p) => p.providerId === "google.com");
    return (
      <>
        <p className="identity">{user.email}</p>
        {syncError && (
          <div role="alert">
            <p>{syncError}</p>
            <button className="secondary" onClick={retry}>
              {t("Retry save", "फिर सहेजें")}
            </button>
          </div>
        )}
        <div className="line">
          <button
            disabled={saving || busy}
            className="secondary"
            onClick={() => {
              if (
                !syncError ||
                confirm(
                  t(
                    "Unsaved edits will be lost. Sign out?",
                    "बिना सहेजे बदलाव हटेंगे। साइन आउट करें?",
                  ),
                )
              )
                run(() => signOut(auth));
            }}
          >
            {t("Sign out", "साइन आउट")}
          </button>
          <button
            className="link"
            disabled={saving || busy}
            onClick={() => confirmRemoval(!remove)}
          >
            {remove ? t("Cancel", "रद्द करें") : t("Delete account", "खाता हटाएँ")}
          </button>
        </div>
        {remove && (
          <form
            className="summary"
            onSubmit={(e) => {
              e.preventDefault();
              const pass = e.currentTarget.elements.password?.value;
              if (
                !confirm(
                  t(
                    "Permanently delete your account and private data?",
                    "खाता और निजी डेटा हमेशा के लिए हटाएँ?",
                  ),
                )
              )
                return;
              run(async () => {
                if (google)
                  await reauthenticateWithPopup(user, new GoogleAuthProvider());
                else
                  await reauthenticateWithCredential(
                    user,
                    EmailAuthProvider.credential(user.email, pass),
                  );
                const link = doc(db, "links", user.uid);
                const connection = await getDocFromServer(link);
                const room = connection.data()?.room;
                const batch = writeBatch(db);
                if (room) {
                  const ref = doc(db, "groups", room);
                  let snap;
                  try {
                    snap = await getDocFromServer(ref);
                  } catch (e) {
                    if (e.code !== "permission-denied") throw e;
                  }
                  if (snap?.exists()) {
                    if (snap.data().owner === user.uid) {
                      note(
                        t(
                          "End sharing in Family before deleting the owner account.",
                          "पहले परिवार में साझा करना बंद करें।",
                        ),
                      );
                      return;
                    }
                    clearThreads(batch, room, snap.data().members, user.uid);
                    batch.update(ref, {
                      members: arrayRemove(user.uid),
                      ["updates." + user.uid]: deleteField(),
                    });
                  }
                }
                await stopPush(user);
                batch.delete(link);
                batch.delete(profile(user));
                await batch.commit();
                await deleteUser(user);
                await clearOffline(user.email);
              });
            }}
          >
            <p>
              {t(
                "Deletes your private data and removes you from your family. Copies and contributions already shared with others remain.",
                "निजी डेटा हटेगा और आप परिवार से हटेंगे। साझा की गई सामग्री रह सकती है।",
              )}
            </p>
            {!google && (
              <label>
                {t("Confirm password", "पासवर्ड की पुष्टि")}
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  name="password"
                />
              </label>
            )}
            <button className="danger wide" disabled={busy || saving}>
              {t("Permanently delete account", "खाता हमेशा के लिए हटाएँ")}
            </button>
          </form>
        )}
        {alert}
      </>
    );
  }
  if (!app || (!testing && import.meta.env.VITE_AUTH !== "enabled"))
    return (
      <p>
        {t(
          "Sign-in is unavailable. Please try again later.",
          "साइन इन उपलब्ध नहीं है। बाद में कोशिश करें।",
        )}
      </p>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(() =>
          (signup
            ? createUserWithEmailAndPassword
            : signInWithEmailAndPassword)(
            auth,
            f.get("email").trim(),
            f.get("password"),
          ),
        );
      }}
    >
      <h1>
        {signup
          ? t("Create your account", "खाता बनाएँ")
          : t("Welcome back", "फिर से स्वागत है")}
      </h1>
      <p>
        {signup
          ? t(
              "Join CartZippi to start your first list.",
              "पहली सूची बनाने के लिए जुड़ें।",
            )
          : t(
              "Sign in to CartZippi to continue.",
              "जारी रखने के लिए साइन इन करें।",
            )}
      </p>
      {!testing && import.meta.env.VITE_GOOGLE === "enabled" && (
        <>
          <button
            type="button"
            className="secondary wide google"
            disabled={busy}
            onClick={() =>
              run(() => signInWithPopup(auth, new GoogleAuthProvider()))
            }
          >
            {t("Continue with Google", "Google से जारी रखें")}
          </button>
          <div className="divider">{t("or use email", "या ईमेल से")}</div>
        </>
      )}
      <label>
        {t("Email", "ईमेल")}
        <input
          required
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
        />
      </label>
      <label>
        {t("Password", "पासवर्ड")}
        <input
          required
          type="password"
          minLength={signup ? 8 : 1}
          autoComplete={signup ? "new-password" : "current-password"}
          name="password"
          placeholder={
            signup ? t("At least 8 characters", "कम से कम 8 अक्षर") : ""
          }
        />
      </label>
      <button disabled={busy} className="primary wide">
        {signup ? t("Create account", "खाता बनाएँ") : t("Sign in", "साइन इन")}
      </button>
      <div className="line">
        <button
          type="button"
          disabled={busy}
          className="link"
          onClick={() => {
            mode(!signup);
            note("");
          }}
        >
          {signup
            ? t("Existing account", "पहले से खाता है")
            : t("New account", "नया खाता")}
        </button>
        {!signup && (
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={(e) => {
              const input = e.currentTarget.form.elements.email;
              if (!input.reportValidity()) return;
              run(async () => {
                try {
                  await sendPasswordResetEmail(auth, input.value.trim());
                } catch (e) {
                  if (e.code !== "auth/user-not-found") throw e;
                }
                note(
                  t(
                    "If this email has an account, check your inbox for a reset link.",
                    "यदि खाता है, तो रीसेट लिंक के लिए ईमेल देखें।",
                  ),
                );
              });
            }}
          >
            {t("Forgot password?", "पासवर्ड भूल गए?")}
          </button>
        )}
      </div>
      {alert}
    </form>
  );
}
const uuid = () => crypto.randomUUID();
export function Family({ user, l, t, toast, open, importList }) {
  const [loading, wait] = useState(!!user);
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
        const id = s.data()?.room || "";
        select(id);
        if (!id) wait(false);
      },
      (e) => {
        issue(e);
        wait(false);
      },
    );
  }, [user]);
  useEffect(() => {
    setCode("");
    view(null);
    setNotice("");
    if (!room || !user) return;
    return onSnapshot(
      group(room),
      { includeMetadataChanges: true },
      (s) => {
        if (s.metadata.fromCache || s.metadata.hasPendingWrites) return;
        wait(false);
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
        wait(false);
        setNotice("This shared list is no longer available.");
      },
    );
  }, [room, user]);
  function display(uid) {
    const alias = data?.aliases?.[uid];
    const label =
      typeof alias === "string" && alias
        ? alias
        : uid === data?.owner
          ? t("Owner", "मालिक")
          : t("Member", "सदस्य");
    return label + " · " + (uid === user.uid ? t("You", "आप") : uid.slice(-6));
  }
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
      createdAt: serverTimestamp(),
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
        ) : loading ? (
          <p>{t("Opening your family list…", "परिवार की सूची खुल रही है…")}</p>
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
            <Direct
              user={user}
              key={"direct" + room}
              {...{ db, room, t, display, importList }}
              uid={user.uid}
              members={data.members}
              list={l}
            />
            <FamilyUpdate
              key={room}
              t={t}
              uid={user.uid}
              display={display}
              data={data}
              publish={(value) =>
                updateDoc(
                  group(room),
                  new FieldPath("updates", user.uid),
                  value ? { ...value, at: serverTimestamp() } : deleteField(),
                )
              }
            />
            <form
              className="line member-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const alias = e.currentTarget.elements.alias.value.trim();
                if (!alias) return;
                try {
                  await updateDoc(
                    group(room),
                    new FieldPath("aliases", user.uid),
                    alias,
                  );
                  toast(t("Name shared with family", "परिवार में नाम सहेजा"));
                } catch (e) {
                  issue(e);
                }
              }}
            >
              <input
                key={data.aliases?.[user.uid] || "new"}
                name="alias"
                maxLength="36"
                required
                aria-label="Family nickname"
                defaultValue={data.aliases?.[user.uid] || ""}
                placeholder={t("Your family nickname", "परिवार में आपका नाम")}
              />
              <button className="link">{t("Save name", "नाम सहेजें")}</button>
            </form>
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
            <details className="family-updates">
              <summary>
                {t("Shared pantry", "साझा पैंट्री")} ·{" "}
                {data.items.filter((i) => i.staple === true).length}
              </summary>
              <p>
                {t(
                  "Mark staples in Details. Tap a collected staple to request it again.",
                  "विवरण में ज़रूरी चीज़ें चुनें। खरीदी चीज़ दोबारा मँगाने के लिए चुनें।",
                )}
              </p>
              {data.items
                .filter((i) => i.staple === true)
                .map((i) => (
                  <button
                    className="link wide"
                    key={i.id}
                    disabled={!i.done}
                    onClick={() =>
                      modify((items) =>
                        items.map((x) =>
                          x.id === i.id ? { ...x, done: false } : x,
                        ),
                      ).catch(issue)
                    }
                  >
                    {i.name} ·{" "}
                    {i.done
                      ? t("Buy again", "फिर से खरीदें")
                      : t("On list", "सूची में")}
                  </button>
                ))}
            </details>
            {data.items.some((i) => !i.done && i.assignee === user.uid) && (
              <button
                className="secondary wide"
                onClick={() =>
                  importList(
                    {
                      ...data,
                      items: data.items.filter(
                        (i) => !i.done && i.assignee === user.uid,
                      ),
                    },
                    true,
                  )
                }
              >
                {t(
                  "Add my assignments to my list",
                  "मेरे ज़िम्मे का सामान अपनी सूची में जोड़ें",
                )}
              </button>
            )}
            {data.items.map((i) => (
              <FamilyItem
                key={i.id}
                entry={i}
                members={data.members}
                uid={user.uid}
                {...{ display, t, modify, issue }}
              />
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
                  disabled={data.members.length >= 12}
                  onClick={() => invite().catch(issue)}
                >
                  {data.members.length >= 12
                    ? t("Family full (12 members)", "परिवार पूरा है (12 सदस्य)")
                    : t("Invite member", "सदस्य आमंत्रित करें")}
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
                          "End sharing and delete this family list and its private threads for everyone?",
                          "सभी के लिए सूची और निजी संदेश हटाएँ?",
                        ),
                      )
                    )
                      return;
                    const batch = writeBatch(db);
                    clearThreads(batch, room, data.members);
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
                      onClick={() => {
                        if (
                          !confirm(
                            t(
                              "Remove this member and delete their private threads in this group?",
                              "इस सदस्य और उससे जुड़े निजी संदेशों को हटाएँ?",
                            ),
                          )
                        )
                          return;
                        const batch = writeBatch(db);
                        clearThreads(batch, room, data.members, m);
                        batch.update(group(room), {
                          members: arrayRemove(m),
                          ["updates." + m]: deleteField(),
                        });
                        batch.commit().catch(issue);
                      }}
                    >
                      {t("Remove", "हटाएँ")} {display(m)}
                    </button>
                  ))}
              </>
            ) : (
              <button
                className="danger wide"
                onClick={async () => {
                  const batch = writeBatch(db);
                  if (
                    !confirm(
                      t(
                        "Leave and delete your private threads in this group?",
                        "समूह छोड़ें और अपने निजी संदेश हटाएँ?",
                      ),
                    )
                  )
                    return;
                  clearThreads(batch, room, data.members, user.uid);
                  batch.update(group(room), {
                    members: arrayRemove(user.uid),
                    ["updates." + user.uid]: deleteField(),
                  });
                  batch.delete(doc(db, "links", user.uid));
                  await batch.commit().catch(issue);
                }}
              >
                {t("Leave", "छोड़ें")}
              </button>
            )}
          </>
        )}
      </article>
    </div>
  );
}
