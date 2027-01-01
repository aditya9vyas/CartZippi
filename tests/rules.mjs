import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  writeBatch,
  Timestamp,
  serverTimestamp,
  deleteField,
} from "firebase/firestore";
import fs from "node:fs";
const env = await initializeTestEnvironment({
  projectId: "demo-cartzippi",
  firestore: { rules: fs.readFileSync("firestore.rules", "utf8") },
});
try {
  const [a, b, c] = ["a", "b", "c"].map((uid) =>
    env.authenticatedContext(uid).firestore(),
  );
  const g = (db) => doc(db, "groups", "one"),
    token = crypto.randomUUID();
  const inv = (db) => doc(db, "invites", token);
  await setDoc(doc(a, "private", "a"), { data: "test" });
  await assertFails(getDoc(doc(b, "private", "a")));
  await assertFails(setDoc(doc(b, "private", "a"), {}));
  await assertFails(
    getDoc(doc(env.unauthenticatedContext().firestore(), "private", "a")),
  );
  await setDoc(g(a), {
    name: "one",
    createdAt: serverTimestamp(),
    owner: "a",
    members: ["a"],
    items: [],
  });
  await assertFails(getDoc(g(b)));
  await assertFails(updateDoc(g(b), { members: arrayUnion("b") }));
  await setDoc(inv(a), {
    room: "one",
    owner: "a",
    expires: Timestamp.fromMillis(Date.now() + 60000),
  });
  const join = (db, uid) => {
    const batch = writeBatch(db);
    batch.update(g(db), { invite: token, members: arrayUnion(uid) });
    batch.delete(inv(db));
    return batch.commit();
  };
  const expired = crypto.randomUUID();
  await setDoc(doc(a, "invites", expired), {
    room: "one",
    owner: "a",
    expires: Timestamp.fromMillis(Date.now() - 1000),
  });
  await assertFails(getDoc(doc(b, "invites", expired)));
  await assertFails(
    setDoc(doc(b, "invites", crypto.randomUUID()), {
      room: "one",
      owner: "b",
      expires: Timestamp.fromMillis(Date.now() + 1000),
    }),
  );
  await assertSucceeds(join(b, "b"));
  await assertFails(join(c, "c"));
  await assertSucceeds(updateDoc(g(b), { "aliases.b": "Papa" }));
  await assertSucceeds(updateDoc(g(a), { "aliases.a": "Aditya" }));
  await assertFails(updateDoc(g(b), { "aliases.a": "Impersonation" }));
  await assertFails(updateDoc(g(c), { "aliases.c": "Stranger" }));
  await assertSucceeds(updateDoc(g(b), { items: [{ name: "milk" }] }));
  await assertFails(updateDoc(g(b), { owner: "b" }));
  await assertFails(updateDoc(g(b), { members: arrayUnion("c") }));
  const dm = (db) => doc(db, "groups", "one", "outbox", "a", "to", "b");
  const privateNote = { body: "private", at: serverTimestamp() };
  await assertSucceeds(getDoc(dm(a)));
  await assertSucceeds(setDoc(dm(a), privateNote));
  await assertSucceeds(getDoc(dm(b)));
  await assertFails(setDoc(dm(b), privateNote));
  const token2 = crypto.randomUUID();
  const ref = (db) => doc(db, "invites", token2);
  await setDoc(ref(a), {
    room: "one",
    owner: "a",
    expires: Timestamp.fromMillis(Date.now() + 60000),
  });
  const extra = writeBatch(c);
  extra.update(g(c), { invite: token2, members: arrayUnion("c") });
  extra.delete(ref(c));
  await extra.commit();
  await assertFails(getDoc(dm(c)));
  await updateDoc(g(a), { members: arrayRemove("c") });
  await assertFails(getDoc(dm(c)));
  await assertFails(setDoc(dm(a), { ...privateNote, body: "x".repeat(30001) }));
  const message = { text: "Buy tea", media: "", at: serverTimestamp() };
  await assertFails(updateDoc(g(c), { "updates.c": message }));
  await assertFails(updateDoc(g(b), { "updates.a": message }));
  await assertFails(
    updateDoc(g(b), { "updates.b": { ...message, media: "X".repeat(52001) } }),
  );
  await assertSucceeds(updateDoc(g(b), { "updates.b": message }));
  await assertFails(updateDoc(g(a), { "updates.b": deleteField() }));
  await assertFails(updateDoc(g(a), { members: arrayRemove("b") }));
  await updateDoc(g(a), {
    members: arrayRemove("b"),
    "updates.b": deleteField(),
  });
  await assertFails(getDoc(g(b)));
  await assertFails(getDoc(dm(b)));
  await assertFails(getDoc(dm(a)));
  await assertFails(updateDoc(g(b), { items: [] }));
  console.log("Privacy, invite, membership and revocation checks passed");
} finally {
  await env.cleanup();
}
