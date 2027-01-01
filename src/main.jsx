import { BackgroundAlerts, stopPush } from "./notifications";
import { clearOffline } from "./offline";
import { OfflineList } from "./offline-list";
import { Shopping, ShoppingNotice, usePriceChecks } from "./shopping";
import { identify, prices, resolveCode } from "./catalog";
import snapshot from "./prices.json";
import { ReviewReceipt } from "./receipt";
import { Spending, ProductHistory } from "./insights";
import { mergeChecklist } from "./core";
import { createPortal } from "react-dom";
import React, { useState as state, useEffect as effect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  ListChecks,
  ShoppingBasket,
  Users,
  MapPin,
  Bell,
  UserRound,
  ChevronDown,
  ChevronRight,
  Search,
  Mic,
  ScanBarcode,
  ReceiptText,
  ShoppingCart,
  Plus,
  ArrowRight,
  Minus,
  X,
  Check,
  Trash2,
  Heart,
  Package,
  Store,
  ArrowUpRight,
  Clock3,
  Languages,
  Navigation,
  Settings2,
  Copy,
  History,
  Bookmark,
  NotebookPen,
  Wallet,
  ChartNoAxesColumn,
  Tag,
  ClipboardList,
  SlidersHorizontal,
  Share2,
} from "lucide-react";
import {
  clean,
  product,
  paise,
  money,
  normalized,
  estimate,
  baskets,
  staleOffer,
  migrate,
  delivery,
  eligibleOffers,
  receipt,
} from "./core";
import "./style.css";
import { LoginGate } from "./login";
import { Account, Family, save } from "./cloud";
const id = () => crypto.randomUUID();
const stamp = () => new Date().toISOString();
const date = (d) =>
  new Date(d).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const blank = (name = "Shopping list") => ({
  id: id(),
  name,
  items: [],
  shops: [],
  store: "DMart",
  budget: null,
});
const item = (name) => ({
  id: id(),
  name,
  qty: 1,
  price: null,
  offers: [],
  done: false,
  amount: 1,
  unit: "item",
});
const initial = () => ({
  lists: [blank()],
  history: [],
  places: [],
  pin: "",
  watch: [],
  recent: [],
  large: false,
  hi: false,
});
const local = () =>
  JSON.parse(localStorage.getItem("cz-guest") || "null") || initial();
const stores = [
  ["Amazon", "https://www.amazon.in/s?k="],
  ["Flipkart", "https://www.flipkart.com/search?q="],
  ["BigBasket", "https://www.bigbasket.com/ps/?q="],
  ["JioMart", "https://www.jiomart.com/search/"],
  ["Blinkit", "https://blinkit.com/s/?q="],
  ["Zepto", "https://www.zeptonow.com/search?query="],
  ["DMart", "https://www.dmart.in/search?searchTerm="],
];
const rupee = {
  type: "number",
  min: 0,
  max: 99999999,
  step: 0.01,
  inputMode: "decimal",
};
function Sheet({ title, close, children }) {
  const ref = useRef();
  effect(() => {
    ref.current.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="line">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function App({ user, data }) {
  const [d, set] = state(() => migrate(data || initial())),
    [saving, setSaving] = state(false),
    [syncError, failSync] = state(""),
    [idx, setIdx] = state(
      () => Number(sessionStorage.getItem("cz-selected-" + user.uid)) || 0,
    ),
    [page, change] = state("home"),
    [modal, open] = state(""),
    [draft, edit] = state(null),
    [q, query] = state(""),
    [msg, notify] = state(""),
    [busy, wait] = state(""),
    [bill, setBill] = state(""),
    [ocr, scanText] = state(""),
    [filter, find] = state(""),
    [productName, showProduct] = state(""),
    [report, review] = state(null);
  const sequence = useRef(0),
    toastTimer = useRef(),
    current = useRef(user);
  function index(n) {
    sessionStorage.setItem("cz-selected-" + user.uid, n);
    setIdx(n);
  }
  function toast(s) {
    notify(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => notify(""), 4500);
  }
  const l = d.lists[idx] || d.lists[0],
    pin = d.pin,
    activeShops = delivery(l, pin),
    t = (a, b) => (d.hi ? b : a),
    close = () => open("");
  effect(() => {
    const navigate = (destination) => {
      if (destination === "family") {
        change("family");
        open("");
      } else if (destination === "alerts") open("alerts");
    };
    const url = new URL(location.href);
    if (url.searchParams.has("open")) {
      navigate(url.searchParams.get("open"));
      url.searchParams.delete("open");
      history.replaceState(null, "", url);
    }
    const listen = (e) => navigate(e.data?.cartzippiOpen);
    navigator.serviceWorker?.addEventListener("message", listen);
    return () =>
      navigator.serviceWorker?.removeEventListener("message", listen);
  }, []);
  function go(p) {
    change(p);
    close();
    find("");
    window.scrollTo(0, 0);
  }
  effect(
    () => () => {
      current.current = null;
      clearTimeout(toastTimer.current);
    },
    [],
  );
  effect(() => {
    document.documentElement.lang = d.hi ? "hi" : "en";
    document.body.classList.toggle("large", d.large);
  }, [d.hi, d.large]);
  const [offline, setOffline] = state(!navigator.onLine);
  const unsynced = useRef(null);
  effect(() => {
    function reconnect() {
      setOffline(false);
      if (unsynced.current) sync(unsynced.current);
    }
    function disconnect() {
      setOffline(true);
    }
    window.addEventListener("online", reconnect);
    window.addEventListener("offline", disconnect);
    return () => {
      window.removeEventListener("online", reconnect);
      window.removeEventListener("offline", disconnect);
    };
  }, []);
  function sync(next) {
    if (!navigator.onLine) {
      unsynced.current = next;
      setSaving(true);
      return;
    }
    unsynced.current = null;
    const seq = ++sequence.current;
    setSaving(true);
    save(user, next)
      .then(() => {
        if (sequence.current === seq) failSync("");
      })
      .catch((err) => {
        if (sequence.current !== seq) return;
        failSync(
          err.message === "conflict"
            ? t(
                "Another device saved a newer version. Export your changes before reloading.",
                "दूसरे डिवाइस से बदलाव हुए। रीफ़्रेश करने से पहले डेटा डाउनलोड करें।",
              )
            : t(
                "Changes not saved. Stay on this page and retry when online.",
                "बदलाव नहीं सहेजे। ऑनलाइन होकर फिर प्रयास करें।",
              ),
        );
      })
      .finally(() => {
        if (sequence.current === seq && !unsynced.current) setSaving(false);
      });
  }
  effect(() => {
    if (!saving && !syncError) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving, syncError]);
  function patch(fields) {
    const next = { ...d, ...fields };
    set(next);
    sync(next);
  }
  function list(fields, extra = {}) {
    if (fields.shops) {
      fields = {
        ...fields,
        byPin: { ...l.byPin, [pin || "none"]: fields.shops },
        shops: [],
      };
    }
    patch({
      lists: d.lists.map((x) => (x.id === l.id ? { ...l, ...fields } : x)),
      ...extra,
    });
  }
  function update(i, fields) {
    list({
      items: l.items.map((x) => (i.id === x.id ? { ...x, ...fields } : x)),
    });
  }
  function lookup(raw) {
    const name = identify(product(raw));
    if (!name) {
      toast(
        t(
          "Enter a product name. Short links need a title.",
          "उत्पाद का नाम डालें।",
        ),
      );
      return;
    }
    const found = l.items.find(
      (i) => i.name.toLowerCase() === name.toLowerCase(),
    );
    edit(found || item(name));
    query(name);
    open("compare");
  }
  function add(name, qty = 1) {
    name = clean(name);
    if (!name) return;
    const prev = l.items.find(
      (i) => i.name.toLowerCase() === name.toLowerCase(),
    );
    if (prev) update(prev, { qty: prev.qty + qty, done: false });
    else list({ items: [...l.items, { ...item(name), qty }] });
    toast(t("Added to ", "इसमें जोड़ा गया — ") + l.name);
  }
  function watch(i, target = null) {
    patch({
      watch: [
        { name: i.name, target },
        ...d.watch.filter((w) => w.name !== i.name),
      ],
    });
    toast(t("Saved in Pantry", "पैंट्री में सहेजा"));
  }
  const trips = d.history,
    pantry = [
      ...new Set([
        ...d.watch.map((x) => x.name),
        ...trips.flatMap((x) => x.items.map((i) => i.name)),
      ]),
    ];
  const monitor = usePriceChecks(user, d.watch);
  const alerts = d.watch.filter((w) => w.target != null);
  function speak() {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech)
      return toast(
        t(
          "Use your keyboard microphone on this browser.",
          "कीबोर्ड का माइक इस्तेमाल करें।",
        ),
      );
    const r = new Speech();
    r.lang = t("en-IN", "hi-IN");
    r.onresult = (e) => lookup(e.results[0][0].transcript);
    r.onerror = () => toast(t("Voice input unavailable", "आवाज़ उपलब्ध नहीं"));
    r.start();
    toast(t("Listening…", "सुन रहा हूँ…"));
  }
  async function scan(file, mode) {
    if (!file) return;
    const owner = current.current;
    wait(t("Reading image…", "तस्वीर पढ़ रहे हैं…"));
    try {
      if (mode === "barcode") {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const url = URL.createObjectURL(file);
        try {
          const code = (
            await new BrowserMultiFormatReader().decodeFromImageUrl(url)
          ).getText();
          if (owner === current.current) lookup(code);
        } finally {
          URL.revokeObjectURL(url);
        }
      } else {
        const { createWorker } = await import("tesseract.js");
        const worker = await createWorker("eng", 1, {
          workerPath: location.origin + "/ocr/worker.min.js",
          corePath: location.origin + "/ocr",
          langPath: location.origin + "/ocr",
        });
        try {
          const { data } = await worker.recognize(file);
          if (owner === current.current) {
            scanText(data.text);
            setBill(receipt(data.text));
            open("bill");
          }
        } finally {
          await worker.terminate();
        }
      }
    } catch {
      toast(
        t(
          "Could not read image. Try a clear photo or enter manually.",
          "फिर से कोशिश करें या हाथ से भरें।",
        ),
      );
    } finally {
      wait("");
    }
  }
  const labels = {
    home: t("Home", "होम"),
    lists: t("My lists", "सूचियाँ"),
    pantry: t("Pantry", "पैंट्री"),
    family: t("Family", "परिवार"),
    history: t("History", "इतिहास"),
  };
  const nav = Object.entries(labels).map(([key, name], k) => {
    const Icon = [House, ListChecks, ShoppingBasket, Users, History][k];
    return (
      <button
        key={key}
        onClick={() => go(key)}
        className={page === key ? "active" : ""}
      >
        <Icon />
        {name}
      </button>
    );
  });
  const tools = [
    [
      ShoppingCart,
      t("Start trip", "खरीदारी शुरू"),
      t("Shop in-store", "दुकान में खरीदें"),
      "trip",
    ],
    [
      ScanBarcode,
      t("Scan barcode", "बारकोड स्कैन"),
      t("Find a product", "उत्पाद खोजें"),
      "barcode",
    ],
    [
      ReceiptText,
      t("Scan receipt", "बिल स्कैन"),
      t("Check your bill", "बिल देखें"),
      "receipt",
    ],
    [
      Bell,
      t("Price alerts", "मूल्य अलर्ट"),
      t("Track price drops", "कीमत देखें"),
      "alerts",
    ],
  ];
  const done = l.items.filter((i) => i.done),
    total = estimate(l.items),
    cost = estimate(done),
    comparison = baskets(l.items, activeShops, pin);
  function searchBox() {
    return (
      <>
        {" "}
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            lookup(q);
          }}
        >
          <Search />
          <input
            aria-label="Search product"
            maxLength="1500"
            value={q}
            onChange={(e) => query(e.target.value)}
            placeholder={t(
              "Search a product or paste a link",
              "उत्पाद खोजें या लिंक डालें",
            )}
            required
          />
          <button type="button" aria-label="Voice search" onClick={speak}>
            <Mic />
          </button>
          <button className="primary" aria-label="Compare">
            <span>{t("Compare", "तुलना")}</span>
            <ArrowRight />
          </button>
        </form>
        <ShoppingNotice t={t} />
      </>
    );
  }
  function listPicker() {
    return (
      <select
        aria-label="Choose list"
        value={l.id}
        onChange={(e) =>
          index(d.lists.findIndex((x) => x.id === e.target.value))
        }
      >
        {d.lists.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </select>
    );
  }
  function addForm() {
    return (
      <form
        className="add"
        onSubmit={(e) => {
          e.preventDefault();
          add(e.target.elements.title.value);
          e.target.reset();
        }}
      >
        <Plus />
        <input
          required
          maxLength="140"
          name="title"
          placeholder={t("Add an item to your list", "सामान जोड़ें")}
          aria-label="Add item"
        />
        <button>{t("Add", "जोड़ें")}</button>
      </form>
    );
  }
  function rows(items) {
    return items.map((i) => (
      <div className="line row" key={i.id}>
        <button
          aria-label={"Collect " + i.name}
          className={"tick " + (i.done ? "checked" : "")}
          onClick={() => update(i, { done: !i.done })}
        >
          {i.done && <Check />}
        </button>
        <button className="grow start" onClick={() => lookup(i.name)}>
          <strong className={i.done ? "strike" : ""}>{i.name}</strong>
          <small>
            {i.price != null
              ? money(i.price * i.qty)
              : t("Add price", "कीमत डालें")}{" "}
            · {t("Compare", "तुलना")}
          </small>
        </button>
        <div className="counter">
          <button
            aria-label="Decrease"
            disabled={i.qty === 1}
            onClick={() => update(i, { qty: i.qty - 1 })}
          >
            <Minus />
          </button>
          {i.qty}
          <button
            aria-label="Increase"
            onClick={() => update(i, { qty: i.qty + 1 })}
          >
            <Plus />
          </button>
        </div>
        <button
          aria-label="Remove"
          onClick={() => list({ items: l.items.filter((x) => x.id !== i.id) })}
        >
          <X />
        </button>
      </div>
    ));
  }
  function empty(icon, title, body) {
    const Icon = icon;
    return (
      <div className="empty">
        <Icon />
        <strong>{title}</strong>
        <p>{body}</p>
      </div>
    );
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => go("home")}>
            <img src="/icon.svg" alt="" />
            <b>
              Cart<span>Zippi</span>
            </b>
          </button>
          <nav>{nav}</nav>
          <div className="actions">
            <button onClick={() => open("pin")}>
              <MapPin />
              {pin || t("Set PIN", "पिन कोड")}
              <ChevronDown size={14} />
            </button>
            <button aria-label="Language" onClick={() => patch({ hi: !d.hi })}>
              {t("हिंदी", "EN")}
            </button>
            <button
              className="avatar"
              aria-label="Account"
              onClick={() => open("account")}
            >
              {user ? user.email?.[0]?.toUpperCase() : <UserRound />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {offline && (
          <p role="status" className="summary">
            {t(
              "Offline · Keep this tab open. List edits will sync when you reconnect.",
              "ऑफ़लाइन · टैब खुला रखें। कनेक्शन लौटने पर सूची सहेजी जाएगी।",
            )}
          </p>
        )}
        {syncError && (
          <button className="danger wide" onClick={() => open("account")}>
            {syncError}
          </button>
        )}
        {page === "home" &&
          monitor.enabled &&
          alerts.some(
            (w) =>
              monitor.checks[w.name]?.offer &&
              monitor.checks[w.name].target === w.target,
          ) && (
            <button className="secondary wide" onClick={() => open("alerts")}>
              <Bell />
              {t(
                "Possible price drop · Review offers",
                "कीमत कम हो सकती है · ऑफ़र देखें",
              )}
            </button>
          )}
        {page === "home" && (
          <>
            <section className="hero">
              <img src="/basket.webp" alt="" className="basket" />
              <div className="intro">
                <h1>
                  {t("Shop smart.", "स्मार्ट खरीदारी।")}{" "}
                  <span>{t("Save more.", "ज़्यादा बचत।")}</span>
                </h1>
                <p>
                  {t(
                    "Compare online prices with the price in front of you.",
                    "दुकान और ऑनलाइन कीमतों की तुलना करें।",
                  )}
                </p>
                {searchBox()}
                <div className="tries">
                  {t("Try", "आज़माएँ")}
                  {["Amul Ghee 1L", "Surf Excel 1kg", "AirPods 4"].map((n) => (
                    <button key={n} onClick={() => lookup(n)}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </section>
            <h2>{t("Quick actions", "तुरंत करें")}</h2>
            <div className="tools">
              {tools.map(([Icon, title, sub, k]) => (
                <button key={k} onClick={() => open(k)}>
                  <i>
                    <Icon />
                  </i>
                  <span>
                    {title}
                    <small>{sub}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
            <div className="grid">
              <article>
                <div className="line">
                  <h2>
                    <ListChecks />
                    {t("Shopping list", "खरीदारी सूची")}
                  </h2>
                  <button className="link" onClick={() => go("lists")}>
                    {t("View lists", "सूचियाँ देखें")} <ArrowRight />
                  </button>
                </div>
                {d.lists.length > 1 && listPicker()}
                {addForm()}
                {rows(l.items.slice(0, 4))}
                {!l.items.length && (
                  <div className="chips">
                    {["Milk", "Bread", "Eggs", "Rice", "Tea"].map((n) => (
                      <button key={n} onClick={() => add(n)}>
                        <Plus />
                        {n}
                      </button>
                    ))}
                  </div>
                )}
              </article>
              <article>
                <div className="line">
                  <h2>
                    <Clock3 />
                    {t("Recent comparisons", "हाल की तुलना")}
                  </h2>
                  {d.recent.length > 0 && (
                    <button
                      className="link"
                      onClick={() => patch({ recent: [] })}
                    >
                      {t("Clear", "हटाएँ")}
                    </button>
                  )}
                </div>
                {!d.recent.length
                  ? empty(
                      Tag,
                      t("No comparisons yet", "अभी कोई तुलना नहीं"),
                      t(
                        "Search above and save a price to see it here.",
                        "कीमत सहेजने पर यहाँ दिखेगी।",
                      ),
                    )
                  : d.recent.slice(0, 4).map((r) => (
                      <button
                        className="line row wide"
                        key={r.name}
                        onClick={() => {
                          edit(
                            l.items.find((i) => i.name === r.name) || {
                              ...r,
                              id: id(),
                              done: false,
                            },
                          );
                          open("compare");
                        }}
                      >
                        {r.name}
                        <small>{money(r.price)}</small>
                        <ChevronRight />
                      </button>
                    ))}
              </article>
            </div>
          </>
        )}
        {page === "lists" && (
          <>
            <div className="line top">
              <h1>{labels.lists}</h1>
              <button className="primary" onClick={() => open("new")}>
                <Plus />
                {t("New list", "नई सूची")}
              </button>
            </div>
            <div className="grid">
              <article>
                <div className="line">
                  {listPicker()}
                  <button
                    aria-label="Duplicate"
                    onClick={() => {
                      patch({
                        lists: [
                          ...d.lists,
                          {
                            ...l,
                            id: id(),
                            name: l.name + " (copy)",
                            items: l.items.map((i) => ({ ...i, done: false })),
                          },
                        ],
                      });
                      index(d.lists.length);
                    }}
                  >
                    <Copy />
                  </button>
                  <button
                    aria-label="Delete list"
                    onClick={() => {
                      if (confirm(t("Delete this list?", "सूची हटाएँ?"))) {
                        patch({
                          lists:
                            d.lists.length > 1
                              ? d.lists.filter((x) => x.id !== l.id)
                              : [blank()],
                        });
                        index(0);
                      }
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
                {addForm()}
                {rows(l.items)}
                <div className="line">
                  <button className="link" onClick={() => open("barcode")}>
                    <ScanBarcode />
                    {t("Scan", "स्कैन")}
                  </button>
                  <button className="link" onClick={() => go("pantry")}>
                    <ShoppingBasket />
                    {labels.pantry}
                  </button>
                  <button className="link" onClick={() => go("family")}>
                    <Share2 />
                    {t("Share", "साझा")}
                  </button>
                </div>
              </article>
              <article>
                <div className="line">
                  <h2>{l.store}</h2>
                  <button className="link" onClick={() => open("trip")}>
                    <Settings2 />
                    {t("Trip settings", "सेटिंग्स")}
                  </button>
                </div>
                <p>
                  {done.length} / {l.items.length} {t("collected", "लिए गए")}
                </p>
                <progress value={done.length} max={l.items.length || 1} />
                <div className="line">
                  {t("In cart", "कार्ट में")}
                  <b>{money(cost)}</b>
                </div>
                <div className="line">
                  {t("Full shelf total", "दुकान का कुल")}
                  <b>{money(total)}</b>
                </div>
                {l.budget != null && (
                  <p>
                    {t("Budget", "बजट")} {money(l.budget)}{" "}
                    {l.items.reduce((s, i) => s + (i.price || 0) * i.qty, 0) >
                    l.budget
                      ? "⚠️"
                      : ""}
                  </p>
                )}
                {l.items.some((i) => i.price == null) && (
                  <p>
                    {t("Missing shelf prices", "दुकान की कीमत बाकी")} ·{" "}
                    {l.items
                      .filter((i) => i.price == null)
                      .map((i) => i.name)
                      .join(", ")}
                  </p>
                )}
                <h3>
                  {t("Online baskets", "ऑनलाइन कार्ट")} ·{" "}
                  {pin || t("No PIN", "पिन नहीं")}
                </h3>
                {comparison.rows.some((s) => s.stale > 0) && (
                  <p role="status">
                    {t(
                      "Prices over 24 hours old are excluded. Reopen these items to refresh.",
                      "24 घंटे से पुरानी कीमतें हटाई गई हैं। फिर से सामान खोलें।",
                    )}
                  </p>
                )}
                {comparison.rows.map((s) => (
                  <div className="line" key={s.name}>
                    <span>
                      {s.name}
                      {!s.feeKnown && (
                        <small> · {t("Fee unconfirmed", "शुल्क अपुष्ट")}</small>
                      )}
                      {s.stale > 0 && (
                        <small>
                          {" "}
                          · {s.stale} {t("expired", "पुरानी")}
                        </small>
                      )}
                    </span>
                    <small>
                      {s.missing
                        ? s.missing + t(" missing", " बाकी")
                        : s.total == null
                          ? t("Below minimum", "न्यूनतम से कम")
                          : money(s.total)}
                    </small>
                  </div>
                ))}
                {comparison.limited && (
                  <p>
                    {t(
                      "Large basket. These suggestions may miss a lower total.",
                      "बड़ा कार्ट। इससे कम कुल भी संभव है।",
                    )}
                  </p>
                )}
                {comparison.best && (
                  <p>
                    {t("Suggested split", "सुझाव")}{" "}
                    {money(comparison.best.total)}
                    <br />
                    {l.items
                      .map(
                        (i, k) =>
                          i.name + " → " + comparison.best.assignment[k],
                      )
                      .join(", ")}
                  </p>
                )}
                {total != null && comparison.best && (
                  <div className="summary">
                    {total === comparison.best.total
                      ? t("Same total", "समान कुल")
                      : total < comparison.best.total
                        ? t("Save in store", "दुकान में बचत")
                        : t("Save online", "ऑनलाइन बचत")}{" "}
                    ·{" "}
                    <strong>
                      {money(Math.abs(total - comparison.best.total))}
                    </strong>
                  </div>
                )}
                <p>
                  {t(
                    "Totals use offers saved for this PIN. Unconfirmed fees count as ₹0. Check final charges and availability at checkout.",
                    "इस पिन के लिए सहेजी कीमतें। अपुष्ट शुल्क ₹0 माना है। अंतिम शुल्क और उपलब्धता जाँचें।",
                  )}
                </p>
                <button className="secondary wide" onClick={() => open("fees")}>
                  {t("Delivery fees & minimums", "डिलीवरी शुल्क")}
                </button>
                <button
                  className="primary wide"
                  disabled={!l.items.length}
                  onClick={() => {
                    setBill("");
                    scanText("");
                    open("bill");
                  }}
                >
                  {t("Finish trip", "खरीदारी पूरी करें")}
                  <ArrowRight />
                </button>
              </article>
            </div>
          </>
        )}
        {page === "pantry" && (
          <article>
            <div className="line">
              <h1>{labels.pantry}</h1>
              <button className="link" onClick={() => open("alerts")}>
                <Bell />
                {t("Alerts", "अलर्ट")}
              </button>
            </div>
            <p>
              {t(
                "Purchased and saved products. Choose a list, then add what you need.",
                "खरीदे और सहेजे गए उत्पाद। सूची चुनें और जोड़ें।",
              )}
            </p>
            {listPicker()}
            <input
              type="search"
              value={filter}
              onChange={(e) => find(e.target.value)}
              placeholder={t("Filter products", "उत्पाद खोजें")}
            />
            {pantry
              .filter((n) => n.toLowerCase().includes(filter.toLowerCase()))
              .map((n) => {
                const past = trips.filter((r) =>
                    r.items.some((i) => i.name === n),
                  ),
                  last = past[0];
                return (
                  <div className="line row" key={n}>
                    <button
                      className="grow start"
                      onClick={() => {
                        if (!last) return lookup(n);
                        showProduct(n);
                        open("purchases");
                      }}
                    >
                      {n}
                      <small>
                        {last
                          ? date(last.at) +
                            " · " +
                            last.store +
                            " · " +
                            past.length +
                            "× · " +
                            money(last.items.find((i) => i.name === n).price)
                          : t("Saved", "सहेजा")}
                      </small>
                    </button>
                    <button className="secondary" onClick={() => add(n)}>
                      <Plus />
                      {t("Add", "जोड़ें")}
                    </button>
                  </div>
                );
              })}
            {!pantry.length &&
              empty(
                ShoppingBasket,
                t("Build your pantry", "अपनी पैंट्री बनाएँ"),
                t(
                  "Finish a trip or save a product from search.",
                  "खरीदारी पूरी करें या उत्पाद सहेजें।",
                ),
              )}
          </article>
        )}
        {page === "family" && (
          <Family
            {...{ user, l, t, toast, go, open }}
            importList={(v, merge = false) => {
              if (merge) {
                list({ items: mergeChecklist(l.items, v.items, item) });
                go("lists");
                toast(t("Merged into ", "सूची में जोड़ा — ") + l.name);
                return;
              }
              patch({
                lists: [
                  ...d.lists,
                  {
                    ...blank(v.name),
                    items: v.items.map((x) => ({
                      ...item(x.name),
                      qty: x.qty,
                      done: x.done,
                    })),
                  },
                ],
              });
              index(d.lists.length);
              go("lists");
            }}
          />
        )}
        {page === "history" && (
          <article>
            <h1>{labels.history}</h1>
            {!!trips.length && <Spending trips={trips} t={t} />}
            {!trips.length &&
              empty(
                ReceiptText,
                t("No completed trips", "कोई खरीदारी नहीं"),
                t(
                  "Finish your shopping trip to see your report.",
                  "रिपोर्ट के लिए खरीदारी पूरी करें।",
                ),
              )}
            {trips.map((r) => (
              <button
                key={r.id}
                className="line row wide"
                onClick={() => {
                  review(r);
                  open("report");
                }}
              >
                {r.store} · {date(r.at)}
                <b>{money(r.paid)}</b>
                <ChevronRight />
              </button>
            ))}
          </article>
        )}
        <footer>
          {t("Personal account", "निजी खाता")}
          <button onClick={() => open("account")}>
            {t("Privacy & settings", "गोपनीयता और सेटिंग्स")}
          </button>
          <a href="https://echoqueue-desk.aditya9vyassuas.workers.dev/issue/cartzippi" target="_blank" rel="noopener noreferrer" style={{color:"inherit"}}>Report an issue</a>
        </footer>
      </main>
      <nav className="mobile">{nav}</nav>
      {modal === "purchases" && (
        <Sheet title={t("Purchase history", "खरीद इतिहास")} close={close}>
          <ProductHistory
            t={t}
            trips={trips}
            name={productName}
            compare={() => lookup(productName)}
            add={() => {
              add(productName);
              close();
            }}
          />
        </Sheet>
      )}
      {modal === "compare" && (
        <Compare
          key={draft.id}
          user={user}
          {...{ draft, t, l, close, toast, watch, pin, d }}
          commit={(i, shops) => {
            const items = l.items.filter((x) => x.id !== i.id);
            if (
              items.some((x) => x.name.toLowerCase() === i.name.toLowerCase())
            )
              return toast(t("Already on list", "पहले से मौजूद"));
            const recent = [
              { ...i, at: stamp() },
              ...d.recent.filter((r) => r.name !== i.name),
            ].slice(0, 20);
            const prices = eligibleOffers(
              i.offers.filter((o) => o.pin === pin),
              shops,
              i.qty,
            ).map((o) => o.total / i.qty);
            if (i.price != null) prices.push(i.price);
            const hit = alerts.some(
              (a) => a.name === i.name && Math.min(...prices) <= a.target,
            );
            const updates = l.items.some((x) => x.id === i.id)
              ? l.items.map((x) => (x.id === i.id ? i : x))
              : [...items, i];
            list({ items: updates, shops }, { recent });
            close();
            query("");
            toast(
              hit
                ? t("Price target reached!", "लक्ष्य मूल्य मिला!")
                : t("Saved to ", "इसमें सहेजा — ") + l.name,
            );
            if (hit && window.Notification?.permission === "granted")
              navigator.serviceWorker?.ready.then((r) =>
                r.showNotification("CartZippi", {
                  body: t("Price target reached!", "लक्ष्य मूल्य मिला!"),
                }),
              );
          }}
        />
      )}
      {modal === "account" && (
        <Sheet title={t("Account & privacy", "खाता और गोपनीयता")} close={close}>
          <Account {...{ user, t, saving, syncError }} retry={() => sync(d)} />
          <OfflineList
            t={t}
            user={user}
            list={l}
            restore={(data) => {
              patch({
                lists: [
                  ...d.lists,
                  {
                    ...blank(data.name + " · " + t("Offline", "ऑफ़लाइन")),
                    items: data.items.map((x) => ({
                      ...item(x.name),
                      qty: x.qty,
                      done: x.done,
                    })),
                  },
                ],
              });
              index(d.lists.length);
              go("lists");
            }}
          />
          {user && saving && <p role="status">{t("Saving…", "सहेज रहे हैं…")}</p>}
          {local().lists.some((v) => v.items.length > 0) && (
            <details>
              <summary>{t("Copy a guest list", "अतिथि सूची कॉपी करें")}</summary>
              <p>
                {t(
                  "Only names and quantities are copied. The guest original stays in this browser.",
                  "केवल नाम और मात्रा कॉपी होंगी। मूल सूची इसी ब्राउज़र में रहेगी।",
                )}
              </p>
              {local().lists.some((v) => v.items.length) ? (
                local()
                  .lists.filter((v) => v.items.length)
                  .map((v) => (
                    <button
                      key={v.id}
                      className="secondary wide"
                      onClick={() => {
                        const copy = {
                          ...blank(v.name),
                          items: v.items.map((x) => ({
                            ...item(x.name),
                            qty: x.qty,
                          })),
                        };
                        patch({ lists: [...d.lists, copy] });
                        index(d.lists.length);
                        go("lists");
                      }}
                    >
                      <Copy />
                      {v.name} ({v.items.length})
                    </button>
                  ))
              ) : (
                <small>{t("No guest items", "कोई सामान नहीं")}</small>
              )}
            </details>
          )}
          <button
            className="line wide"
            onClick={() => patch({ large: !d.large })}
          >
            {t("Large text mode", "बड़े अक्षर")} {d.large ? "✓" : "○"}
          </button>
          <button className="line wide" onClick={() => patch({ hi: !d.hi })}>
            <Languages />
            English / हिंदी
          </button>
          <p>
            {t(
              "Only the lists you share go to your family. Sign out when you finish on a shared device.",
              "सिर्फ़ साझा सूचियाँ परिवार को दिखती हैं। साझा डिवाइस पर काम के बाद साइन आउट करें।",
            )}
          </p>
          <button
            className="secondary wide"
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(d)], { type: "application/json" }),
              );
              a.download = "cartzippi.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            }}
          >
            {t("Export personal data", "डेटा डाउनलोड")}
          </button>
          <button
            className="danger wide"
            onClick={async () => {
              if (
                confirm(
                  t(
                    "Erase all personal lists, history and settings?",
                    "सभी निजी सूचियाँ और इतिहास हटाएँ?",
                  ),
                )
              ) {
                try {
                  await stopPush(user);
                  await clearOffline(user.email);
                } catch {
                  return toast(
                    t(
                      "Could not clear alerts or offline data. Please retry online.",
                      "डेटा नहीं मिटा। ऑनलाइन फिर प्रयास करें।",
                    ),
                  );
                }
                patch(initial());
                index(0);
                go("home");
              }
            }}
          >
            {t("Erase personal shopping data", "निजी खरीदारी डेटा हटाएँ")}
          </button>
        </Sheet>
      )}
      {modal === "pin" && (
        <Sheet title={t("Delivery PIN code", "डिलीवरी पिन कोड")} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const p = e.target.elements.pin.value;
              const pins = (d.searchPins || []).filter((x) => x !== p);
              patch({
                pin: p,
                places: [...new Set([p, ...d.places])],
                searchPins: e.target.elements.usePin.checked
                  ? [p, ...pins]
                  : pins,
              });
              close();
            }}
          >
            <label>
              {t("Deliver to", "यहाँ डिलीवरी करें")}
              <input
                name="pin"
                id="pin"
                pattern="[1-9][0-9]{5}"
                required
                defaultValue={pin}
                placeholder="452010"
                inputMode="numeric"
                maxLength="6"
              />
            </label>
            <button type="button" className="link" onClick={locate}>
              <Navigation />
              {t("Use current location", "अभी की लोकेशन")}
            </button>
            <p>
              {t(
                "Location lookup sends coordinates to BigDataCloud for an estimated PIN. Only the confirmed PIN is saved. Confirm availability on the retailer website.",
                "अनुमानित पिन के लिए लोकेशन BigDataCloud को भेजी जाती है। केवल चुना पिन सहेजा जाएगा।",
              )}
            </p>
            <label className="pin-consent">
              <input
                name="usePin"
                type="checkbox"
                defaultChecked={!!pin && d.searchPins?.includes(pin)}
              />
              {t(
                "Send this PIN to SerpApi for local shopping searches. Stock and delivery still need confirmation.",
                "स्थानीय खोज के लिए पिन SerpApi को भेजें। स्टॉक और डिलीवरी जाँचें।",
              )}
            </label>
            <button className="primary wide">{t("Save PIN", "पिन सहेजें")}</button>
          </form>
          {d.places.map((p) => (
            <div className="line" key={p}>
              <button
                onClick={() => {
                  patch({ pin: p });
                  close();
                }}
              >
                {p}
              </button>
              <button
                aria-label="Delete PIN"
                onClick={() =>
                  patch({
                    places: d.places.filter((x) => x !== p),
                    searchPins: (d.searchPins || []).filter((x) => x !== p),
                    pin: p === pin ? "" : pin,
                  })
                }
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button
            className="wide"
            onClick={() => {
              patch({ pin: "" });
              close();
            }}
          >
            {t("Continue without PIN", "बिना पिन जारी रखें")}
          </button>
        </Sheet>
      )}
      {["new", "trip"].includes(modal) && (
        <Sheet
          title={
            modal === "new"
              ? t("New list", "नई सूची")
              : t("Shopping trip", "खरीदारी")
          }
          close={close}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.target),
                name = clean(f.get("name"));
              if (!name) return;
              if (modal === "new") {
                patch({ lists: [...d.lists, blank(name)] });
                index(d.lists.length);
              } else
                list({
                  name,
                  store: clean(f.get("store")) || "DMart",
                  budget: f.get("budget") ? paise(f.get("budget")) : null,
                });
              go("lists");
            }}
          >
            {modal === "trip" && listPicker()}
            <label>
              {t("List name", "सूची का नाम")}
              <input
                key={l.id}
                required
                name="name"
                maxLength="60"
                defaultValue={modal === "new" ? "" : l.name}
              />
            </label>
            {modal === "trip" && (
              <div key={l.id}>
                <label>
                  {t("Store", "दुकान")}
                  <input name="store" maxLength="60" defaultValue={l.store} />
                </label>
                <label>
                  {t("Budget (optional)", "बजट (वैकल्पिक)")} ₹
                  <input
                    name="budget"
                    {...rupee}
                    defaultValue={l.budget == null ? "" : l.budget / 100}
                  />
                </label>
              </div>
            )}
            <button className="primary wide">
              {t("Continue", "जारी रखें")}
              <ArrowRight />
            </button>
          </form>
        </Sheet>
      )}
      {modal === "fees" && (
        <Sheet title={t("Order costs in ₹", "ऑर्डर शुल्क ₹")} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.target);
              list({
                shops: activeShops.map((s, k) => ({
                  ...s,
                  fee: paise(f.get("f" + k)),
                  feeKnown: f.get("f" + k) !== "",
                  min: paise(f.get("m" + k)),
                })),
              });
              close();
            }}
          >
            <p>
              {t(
                "Fees and minimums are saved separately for each delivery PIN.",
                "हर पिन के लिए शुल्क और न्यूनतम राशि अलग सहेजी जाती है।",
              )}
            </p>
            {activeShops.length ? (
              activeShops.map((s, k) => (
                <div key={s.name}>
                  <b>{s.name}</b>
                  <div className="line">
                    <label>
                      {t("Fee", "शुल्क")}
                      <input
                        {...rupee}
                        name={"f" + k}
                        placeholder="—"
                        defaultValue={s.feeKnown || s.fee ? s.fee / 100 : ""}
                      />
                    </label>
                    <label>
                      {t("Minimum", "न्यूनतम")}
                      <input
                        {...rupee}
                        name={"m" + k}
                        defaultValue={s.min / 100}
                      />
                    </label>
                  </div>
                </div>
              ))
            ) : (
              <p>
                {t(
                  "Add online prices on an item first.",
                  "पहले ऑनलाइन कीमत भरें।",
                )}
              </p>
            )}
            <button className="primary wide">{t("Save", "सहेजें")}</button>
          </form>
        </Sheet>
      )}
      {["barcode", "receipt"].includes(modal) && (
        <Sheet
          title={
            modal === "receipt"
              ? t("Scan receipt", "बिल स्कैन")
              : t("Scan barcode", "बारकोड स्कैन")
          }
          close={close}
        >
          <p>
            {t(
              "Choose a clear image. Processing happens on this device.",
              "साफ़ तस्वीर चुनें। तस्वीर इसी डिवाइस पर पढ़ी जाएगी।",
            )}
          </p>
          {modal === "barcode" && (
            <p>
              {t(
                "For unknown products, only the barcode is sent to Open Products Facts, Open Food Facts and Open Beauty Facts.",
                "अज्ञात उत्पाद खोजने के लिए सिर्फ बारकोड Open Products Facts, Open Food Facts और Open Beauty Facts को भेजा जाता है।",
              )}
            </p>
          )}
          {busy ? (
            <p>{busy}</p>
          ) : (
            <>
              <label className="secondary upload">
                {t("Take a photo", "फोटो लें")}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => scan(e.target.files[0], modal)}
                />
              </label>
              <label className="secondary upload">
                {t("Choose an image", "तस्वीर चुनें")}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => scan(e.target.files[0], modal)}
                />
              </label>
            </>
          )}
          {modal === "receipt" ? (
            <button
              className="link wide"
              onClick={() => {
                setBill("");
                scanText("");
                open("bill");
              }}
            >
              {t("Enter bill manually", "बिल खुद भरें")}
            </button>
          ) : (
            searchBox()
          )}
        </Sheet>
      )}
      {modal === "bill" && (
        <Sheet title={t("Review final bill", "अंतिम बिल जाँचें")} close={close}>
          {ocr && (
            <label>
              {t(
                "Detected text · verify the total below",
                "पढ़ा गया बिल · राशि जाँचें",
              )}
              <textarea readOnly value={ocr} />
            </label>
          )}
          {ocr && (
            <ReviewReceipt
              ocr={ocr}
              t={t}
              store={l.store}
              total={bill}
              save={(store, rows) => {
                const trip = {
                  ...blank(store + " · " + date(stamp())),
                  store,
                  items: rows.map((r) => ({
                    ...item(r.name),
                    price: r.price,
                    done: true,
                  })),
                };
                patch({ lists: [...d.lists, trip] });
                index(d.lists.length);
                scanText("");
                toast(
                  t(
                    "New trip created. Verify the bill or close to compare prices.",
                    "नई सूची बनी। बिल जाँचें या तुलना के लिए बंद करें।",
                  ),
                );
                change("lists");
              }}
            />
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const selected = done.length ? done : l.items;
              const options = baskets(selected, activeShops, pin);
              const online = options.best;
              const r = {
                id: id(),
                at: stamp(),
                store: l.store,
                items: selected,
                paid: paise(bill),
                shelf: estimate(selected),
                online: online?.total ?? null,
                retailer: online
                  ? [...new Set(online.assignment)].join(" + ")
                  : "",
                estimated: online
                  ? options.limited ||
                    activeShops.some(
                      (s) => online.assignment.includes(s.name) && !s.feeKnown,
                    )
                  : false,
              };
              list(
                { items: done.length ? l.items.filter((i) => !i.done) : [] },
                { history: [r, ...trips] },
              );
              scanText("");
              review(r);
              open("report");
            }}
          >
            <p>
              {l.store} · {t("Buying", "खरीद रहे हैं")}{" "}
              {done.length || l.items.length} / {l.items.length} ·{" "}
              {money(done.length ? cost : total)}
            </p>
            {!l.items.length && (
              <p>
                {t(
                  "Receipt only. Add products to your list for a basket comparison.",
                  "सिर्फ़ बिल। तुलना के लिए सूची में सामान डालें।",
                )}
              </p>
            )}
            {done.length > 0 && done.length < l.items.length && (
              <p>
                {t(
                  "Unchecked items stay on the list. ",
                  "बाकी सामान सूची में रहेगा।",
                )}{" "}
                {l.items
                  .filter((i) => !i.done)
                  .map((i) => i.name)
                  .join(", ")}
              </p>
            )}
            <label>
              {t("Amount actually paid", "भुगतान की राशि")} ₹
              <input
                required
                {...rupee}
                value={bill}
                onChange={(e) => setBill(e.target.value)}
              />
            </label>
            {(done.length ? cost : total) != null && (
              <button
                type="button"
                className="link"
                onClick={() => setBill((done.length ? cost : total) / 100)}
              >
                {t("Use calculated total", "जोड़ी गई राशि लें")}
              </button>
            )}
            <button className="primary wide">
              {t("Confirm purchase", "खरीद की पुष्टि")}
            </button>
          </form>
        </Sheet>
      )}
      {modal === "report" && (
        <Sheet title={report.store + " · " + date(report.at)} close={close}>
          {report.items.map((i) => (
            <div className="line" key={i.id}>
              {i.name} × {i.qty}
              <b>{money(i.price == null ? null : i.price * i.qty)}</b>
            </div>
          ))}
          <h3>
            {t("Paid", "भुगतान")} {money(report.paid)}
          </h3>
          {report.shelf != null && (
            <p>
              {t("Shelf total", "दुकान का कुल")} {money(report.shelf)}
              {report.shelf !== report.paid && (
                <>
                  <br />
                  {report.shelf > report.paid
                    ? t("Bill discount", "बिल पर छूट")
                    : t("Extra paid", "अतिरिक्त भुगतान")}{" "}
                  · {money(Math.abs(report.shelf - report.paid))}
                </>
              )}
            </p>
          )}
          {report.online != null ? (
            <p>
              {report.estimated && (
                <small>
                  {t(
                    "Estimated online total · Check delivery fees",
                    "अनुमानित ऑनलाइन कुल · शुल्क जाँचें",
                  )}
                  <br />
                </small>
              )}
              {report.retailer} · {money(report.online)}
              <br />
              {report.online >= report.paid
                ? t("Saved offline", "दुकान पर बचत")
                : t("Online was cheaper by", "ऑनलाइन सस्ता")}{" "}
              {money(Math.abs(report.online - report.paid))}{" "}
              {Math.max(report.online, report.paid) > 0 &&
                "(" +
                  Math.round(
                    (Math.abs(report.online - report.paid) /
                      Math.max(report.online, report.paid)) *
                      100,
                  ) +
                  "%)"}
            </p>
          ) : (
            <p>
              {t(
                "No complete online basket recorded.",
                "पूरी ऑनलाइन कीमत उपलब्ध नहीं।",
              )}
            </p>
          )}
          <button className="primary wide" onClick={() => window.print()}>
            {t("Print or save PDF", "प्रिंट या PDF")}
          </button>
          <button
            className="secondary wide"
            onClick={() => {
              patch({
                lists: [
                  ...d.lists,
                  {
                    ...blank(report.store),
                    items: report.items.map((i) => ({
                      ...item(i.name),
                      qty: i.qty,
                    })),
                  },
                ],
              });
              index(d.lists.length);
              go("lists");
            }}
          >
            {t("Buy again", "फिर से खरीदें")}
          </button>
        </Sheet>
      )}
      {modal === "alerts" && (
        <Sheet title={t("Price alerts", "मूल्य अलर्ट")} close={close}>
          <p>
            {t(
              "Daily checks send your first three target products to SerpApi while CartZippi is open on this device. Up to 3 searches per day count toward the shared free limit. Confirm the pack and fees.",
              "इस डिवाइस पर ऐप खुला होने पर पहली तीन कीमतें SerpApi से जाँचें। रोज़ अधिकतम 3 खोज साझा सीमा से कटेंगी। पैक और शुल्क जाँचें।",
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.target);
              watch({ name: clean(f.get("name")) }, paise(f.get("target")));
              e.target.reset();
            }}
          >
            <label>
              {t("Product", "उत्पाद")}
              <input name="name" required maxLength="140" />
            </label>
            <label>
              {t("Target price", "लक्ष्य कीमत")} ₹
              <input {...rupee} required name="target" />
            </label>
            <button className="primary wide">
              {t("Set alert", "अलर्ट बनाएँ")}
            </button>
          </form>
          <BackgroundAlerts {...{ user, alerts, t, monitor }} />
          {window.Notification && (
            <button
              className="link"
              onClick={async () =>
                toast(await Notification.requestPermission())
              }
            >
              {t("Enable notifications", "सूचनाएँ चालू करें")}
            </button>
          )}
          {import.meta.env.VITE_SHOPPING_ENDPOINT && (
            <>
              <button
                className="secondary wide"
                aria-pressed={monitor.enabled}
                onClick={monitor.toggle}
              >
                {monitor.enabled
                  ? t("Stop daily checks", "रोज़ जाँच बंद करें")
                  : t("Enable daily checks", "रोज़ जाँच चालू करें")}
              </button>
              {monitor.enabled && (
                <p>
                  {t(
                    "Checks run once per 24 hours while visible. Approved accounts only.",
                    "खुले ऐप में हर 24 घंटे में एक जाँच। केवल स्वीकृत खाते।",
                  )}
                </p>
              )}
              {monitor.checks.failed && (
                <p>{t("Check unavailable", "जाँच उपलब्ध नहीं")}</p>
              )}
              {alerts.slice(0, 3).map((w) => {
                const check = monitor.checks[w.name];
                if (!check) return null;
                if (check.error)
                  return (
                    <p key={w.name}>
                      {t(
                        "Check unavailable for this account or quota.",
                        "खाता या सीमा के कारण जाँच उपलब्ध नहीं।",
                      )}
                    </p>
                  );
                if (check.target !== w.target) return null;
                return (
                  <section key={w.name} className="summary">
                    <strong>{w.name}</strong> ·{" "}
                    {new Date(check.checked).toLocaleString("en-IN")}
                    {check.offer ? (
                      <a
                        className="cz-result"
                        target="_blank"
                        rel="noreferrer"
                        href={check.offer.url}
                      >
                        {check.offer.source} · {money(check.offer.price)} ↗{" "}
                        {check.offer.title}
                      </a>
                    ) : (
                      <p>
                        {t(
                          "No candidate within target",
                          "लक्ष्य के भीतर कीमत नहीं मिली",
                        )}
                      </p>
                    )}
                  </section>
                );
              })}
            </>
          )}
          {d.watch.map((w) => (
            <div className="line" key={w.name}>
              <button onClick={() => lookup(w.name)}>
                {w.name} · {money(w.target)}
              </button>
              <button
                aria-label="Delete alert"
                onClick={() => patch({ watch: d.watch.filter((v) => v !== w) })}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </Sheet>
      )}
      {msg &&
        createPortal(
          <div className="toast" role="status">
            {msg}
          </div>,
          document.querySelector("dialog[open]") || document.body,
        )}
    </>
  );
  function locate() {
    const el = document.getElementById("pin");
    const fail = () => {
      el.placeholder = t("Enter PIN manually", "पिन खुद भरें");
      el.value = "";
      el.focus();
    };
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const res = await fetch(
            "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" +
              coords.latitude.toFixed(3) +
              "&longitude=" +
              coords.longitude.toFixed(3) +
              "&localityLanguage=en",
          );
          const data = await res.json();
          if (/^[1-9]\d{5}$/.test(data.postcode)) el.value = data.postcode;
          else fail();
        } catch {
          fail();
        }
      },
      fail,
      { timeout: 10000 },
    );
  }
}
function Compare({ user, draft, t, l, close, toast, watch, pin, d, commit }) {
  const activeShops = delivery(l, pin);
  const [name, setName] = state(draft.name),
    [shelf, price] = state(draft.price == null ? "" : draft.price / 100),
    [size, amount] = state(draft.amount),
    [unit, setUnit] = state(draft.unit),
    [qty, count] = state(draft.qty);
  const [values, setValues] = state(
    Object.fromEntries(
      draft.offers
        .filter((o) => o.pin === pin && !o.listing && !staleOffer(o))
        .map((o) => [o.shop, o.price / 100]),
    ),
  );
  const [fees, setFees] = state(
    Object.fromEntries(
      activeShops.map((s) => [s.name, s.feeKnown || s.fee ? s.fee / 100 : ""]),
    ),
  );
  const [submitted, submitQuery] = state(draft.name);
  const [source, setSource] = state(null);
  const [status, setStatus] = state("");
  effect(() => {
    if (!/^(?:\d{8}|\d{12,14})$/.test(draft.name)) return;
    const ctrl = new AbortController();
    let active = true;
    setStatus("loading");
    const timer = setTimeout(() => ctrl.abort(), 6500);
    resolveCode(draft.name, ctrl.signal)
      .then((result) => {
        if (!active) return;
        setName((old) => (old === draft.name ? result.title : old));
        setSource(result);
        setStatus("");
      })
      .catch(() => {
        if (active) setStatus("missing");
      });
    return () => {
      active = false;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [draft.name]);
  const matches = prices(name, unit, size);
  const automatic = matches
    .filter((o, i) => matches.findIndex((x) => x.shop === o.shop) === i)
    .map(({ shop, price, at }) => ({
      shop,
      price,
      at: new Date(at).toISOString(),
      pin,
    }));
  const [confirmed, setConfirmed] = state(() =>
    draft.offers.filter((o) => o.pin === pin && o.listing && !staleOffer(o)),
  );
  const [pack, setPack] = state([draft.name, draft.unit, +draft.amount]);
  const samePack = pack[0] === name && pack[1] === unit && pack[2] === +size;
  const chosen = samePack ? confirmed : [];
  const selected = (r) =>
    chosen.some(
      (o) => o.listing === r.url && o.price === r.price && o.title === r.title,
    );
  function select(r, checked) {
    const shop =
      stores.find(
        ([s]) =>
          s.toLowerCase() === r.source.toLowerCase().replace(/\.(in|com)$/, ""),
      )?.[0] || r.source;
    const others = chosen.filter((o) => o.shop !== shop);
    const quoted = /^₹\s*(\d+(?:\.\d{1,2})?)\s+(?:delivery|shipping)$/i.exec(
      r.delivery?.trim() || "",
    );
    if (
      !selected(r) &&
      quoted &&
      Number(quoted[1]) < 100000 &&
      (fees[shop] == null || fees[shop] === "")
    ) {
      setFees({ ...fees, [shop]: quoted[1] });
    }
    setPack([name, unit, +size]);
    setConfirmed(
      selected(r)
        ? others
        : [
            ...others,
            {
              shop,
              pin,
              price: r.price,
              at: new Date(checked).toISOString(),
              listing: r.url,
              title: r.title,
            },
          ],
    );
  }
  const manual = stores
    .filter(([shop]) => values[shop] != null && values[shop] !== "")
    .map(([shop]) => {
      const price = paise(values[shop]);
      const original = draft.offers.find(
        (o) =>
          !o.listing &&
          o.shop === shop &&
          o.pin === pin &&
          o.price === price &&
          !staleOffer(o),
      );
      return { shop, pin, price, at: original?.at || stamp() };
    });
  const offers = [
    ...chosen,
    ...[...automatic, ...manual].filter(
      (o) => !chosen.some((c) => c.shop === o.shop),
    ),
  ];
  const entries = eligibleOffers(
    offers,
    offers.map((o) => ({
      name: o.shop,
      fee: paise(fees[o.shop] || 0),
      min: activeShops.find((s) => s.name === o.shop)?.min || 0,
    })),
    qty,
  );
  const offline = shelf !== "" ? paise(shelf) * qty : null,
    best = entries[0],
    diff = best && offline != null ? offline - best.total : 0;
  const unitName = { g: "kg", ml: "L" }[unit] || unit;
  return (
    <Sheet title={t("Compare prices", "कीमत की तुलना")} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!clean(name)) return;
          const shops = activeShops.map((s) => ({
            ...s,
            fee: paise(fees[s.name] || 0),
            feeKnown: fees[s.name] != null && fees[s.name] !== "",
          }));
          for (const { shop } of offers)
            if (!shops.some((s) => s.name === shop))
              shops.push({
                name: shop,
                feeKnown: fees[shop] != null && fees[shop] !== "",
                fee: paise(fees[shop] || 0),
                min: 0,
              });
          commit(
            {
              ...draft,
              name: clean(name),
              price: shelf === "" ? null : paise(shelf),
              amount: +size,
              unit,
              qty: +qty,
              offers: [
                ...draft.offers.filter(
                  (o) =>
                    o.pin !== pin &&
                    draft.name === clean(name) &&
                    +draft.amount === +size &&
                    draft.unit === unit,
                ),
                ...offers,
              ],
            },
            shops,
          );
        }}
      >
        <div className="line">
          <input
            aria-label="Product"
            required
            maxLength="140"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setConfirmed([]);
              setValues({});
            }}
          />
          <button
            type="button"
            aria-label="Save to pantry"
            onClick={() => {
              if (clean(name))
                watch(
                  { name: clean(name) },
                  d.watch.find((w) => w.name === clean(name))?.target ?? null,
                );
            }}
          >
            <Heart />
          </button>
        </div>
        {status === "loading" && name === draft.name && (
          <p role="status">
            {t(
              "Looking up this barcode on Open Facts…",
              "Open Facts पर बारकोड खोज रहे हैं…",
            )}
          </p>
        )}
        {status === "missing" && name === draft.name && (
          <p>
            {t(
              "No match found. Enter the product name above.",
              "उत्पाद नहीं मिला। ऊपर नाम लिखें।",
            )}
          </p>
        )}
        {source && source.title === name && (
          <a href={source.url} target="_blank" rel="noreferrer">
            {source.site}.org · ODbL ↗
          </a>
        )}
        <div className="line">
          <label>
            {t("Quantity", "संख्या")}
            <input
              type="number"
              min="1"
              max="999"
              required
              value={qty}
              onChange={(e) => count(e.target.value)}
            />
          </label>
          <label>
            {t("Pack size", "पैक माप")}
            <input
              type="number"
              min=".001"
              max="100000"
              step=".001"
              required
              value={size}
              onChange={(e) => amount(e.target.value)}
            />
          </label>
          <label>
            {t("Unit", "इकाई")}
            <select value={unit} onChange={(e) => setUnit(e.target.value)}>
              {["item", "kg", "g", "L", "ml"].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {l.store} ·{" "}
          {t("Shelf price per pack (optional)", "दुकान कीमत प्रति पैक (वैकल्पिक)")}
          <input
            {...rupee}
            placeholder="₹"
            value={shelf}
            onChange={(e) => price(e.target.value)}
          />
        </label>
        {offline != null && size > 0 && (
          <p>
            {money(offline)} · {money(paise(shelf) / normalized(size, unit))}/
            {unitName}
          </p>
        )}
        {name === submitted || name === source?.title ? (
          <Shopping
            key={pin}
            searchPin={d.searchPins?.includes(pin) ? pin : ""}
            size={size}
            unit={unit}
            select={select}
            selected={selected}
            user={user}
            t={t}
            query={
              name === draft.name &&
              /^\d{8,14}$/.test(name) &&
              status !== "missing"
                ? ""
                : name
            }
          />
        ) : (
          <button
            type="button"
            className="secondary"
            disabled={!clean(name)}
            onClick={() => {
              setName(clean(name));
              submitQuery(clean(name));
            }}
          >
            {t("Search updated name", "बदला हुआ नाम खोजें")}
          </button>
        )}
        {chosen.map((o) => (
          <div key={o.shop}>
            <b>
              {o.shop} · {money(o.price)}
            </b>{" "}
            <small>
              {o.title} · {new Date(o.at).toLocaleDateString("en-IN")}
              {fees[o.shop] !== "" && fees[o.shop] != null && (
                <>
                  {" "}
                  · {t("Delivery estimate", "डिलीवरी अनुमान")}{" "}
                  {money(paise(fees[o.shop]))}
                </>
              )}
            </small>
            <button
              type="button"
              className="link"
              onClick={() =>
                setConfirmed(chosen.filter((c) => c.shop !== o.shop))
              }
            >
              {t("Remove offer", "कीमत हटाएँ")}
            </button>
          </div>
        ))}
        {prices(name, "item", 1).length > 0 && (
          <>
            <h3>
              {t("Online listings", "ऑनलाइन कीमतें")} ·{" "}
              {new Date(snapshot.at).toLocaleDateString("en-IN")}
            </h3>
            <div className="cz-links">
              {[1, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={unit === "item" && +size === n}
                  onClick={() => {
                    if (unit !== "item" || +size !== n) {
                      price("");
                      setValues({});
                    }
                    setUnit("item");
                    amount(n);
                  }}
                >
                  {n === 1
                    ? t("Single pen", "एक पेन")
                    : t("Pack of 5", "5 का पैक")}
                </button>
              ))}
            </div>
            {matches.map((o) => (
              <a
                className="cz-result"
                key={o.url}
                href={o.url}
                target="_blank"
                rel="noreferrer"
              >
                <strong>
                  {o.shop} · {o.color} ↗
                </strong>
                <span>
                  {money(o.price)} / {o.pack} · {money(o.price / o.pack)}{" "}
                  {t("each", "प्रति पेन")}
                </span>
              </a>
            ))}
            <a
              className="cz-result"
              href="https://www.flipkart.com/hauser-germany-xo-ball-pen/p/itm2ddded6c47631"
              target="_blank"
              rel="noreferrer"
            >
              <strong>Flipkart · Blue ↗</strong>
              <span>₹299 / 10 · ₹29.90 {t("each", "प्रति पेन")}</span>
              <small>
                {t(
                  "Search result seen 31 Dec 2026. Confirm the price. Excluded from totals.",
                  "31 दिसंबर 2026 का खोज परिणाम। कीमत जाँचें। कुल में शामिल नहीं।",
                )}
              </small>
            </a>
            <p>
              {t(
                "Saved prices. Check ink colour and delivery before buying. Savings exclude unconfirmed fees.",
                "दर्ज कीमतें। रंग और डिलीवरी जाँचें। अपुष्ट शुल्क बचत में शामिल नहीं हैं।",
              )}
            </p>
          </>
        )}
        {!matches.length && !chosen.length && (
          <p>
            {t(
              "No verified basket prices for this pack yet.",
              "इस पैक की कीमतें अभी उपलब्ध नहीं हैं।",
            )}
          </p>
        )}
        <h3>
          {t("Search stores", "दुकानें खोजें")} {pin && "· " + pin}
        </h3>
        <p>
          {t(
            "Check current prices and delivery for your PIN on each site.",
            "हर साइट पर अपने पिन के लिए कीमत और डिलीवरी जाँचें।",
          )}
        </p>
        <div className="cz-links">
          {[
            ["Google Shopping", "https://www.google.com/search?tbm=shop&q="],
            ...stores,
          ].map(([shop, url]) => (
            <a
              target="_blank"
              rel="noreferrer"
              key={shop}
              href={
                url +
                encodeURIComponent(
                  name + (matches.length ? " pack of " + size : ""),
                )
              }
            >
              {shop} ↗
            </a>
          ))}
        </div>
        <details>
          <summary>
            {t("Optional price and delivery adjustments", "वैकल्पिक कीमत और शुल्क")}
          </summary>
          <p>{t("Blank delivery fees count as ₹0.", "खाली शुल्क ₹0 है।")}</p>
          <div className="offer">
            <b>{t("Retailer", "दुकान")}</b>
            <b>{t("Pack ₹", "पैक ₹")}</b>
            <b>{t("Fee ₹", "शुल्क ₹")}</b>
          </div>
          {stores.map(([shop, url]) => (
            <div key={shop} className="offer">
              <a
                target="_blank"
                rel="noreferrer"
                href={url + encodeURIComponent(name)}
              >
                {shop}
                <ArrowUpRight />
              </a>
              <input
                {...rupee}
                aria-label={shop + " price"}
                placeholder="—"
                value={values[shop] ?? ""}
                onChange={(e) =>
                  setValues({ ...values, [shop]: e.target.value })
                }
              />
              <input
                {...rupee}
                aria-label={shop + " fee"}
                placeholder="0"
                value={fees[shop] ?? ""}
                onChange={(e) => setFees({ ...fees, [shop]: e.target.value })}
              />
            </div>
          ))}
          {offers
            .filter((o) => !stores.some(([s]) => s === o.shop))
            .map((o) => (
              <label key={o.shop}>
                {o.shop} · {t("Delivery ₹", "डिलीवरी ₹")}
                <input
                  {...rupee}
                  value={fees[o.shop] ?? ""}
                  onChange={(e) =>
                    setFees({ ...fees, [o.shop]: e.target.value })
                  }
                />
              </label>
            ))}
        </details>
        {[...offers, ...draft.offers.filter((o) => o.pin === pin)].some((o) =>
          staleOffer(o),
        ) && (
          <p>
            {t(
              "Expired prices excluded. Choose a current listing.",
              "पुरानी कीमतें शामिल नहीं हैं। नई कीमत चुनें।",
            )}
          </p>
        )}
        {offers.filter((o) => !staleOffer(o)).length > entries.length && (
          <p>
            {t(
              "Offers below a store minimum are excluded from this single-product comparison.",
              "न्यूनतम ऑर्डर से कम ऑफ़र इस तुलना में शामिल नहीं हैं।",
            )}
          </p>
        )}
        {best && (
          <section className="summary">
            {(fees[best.shop] == null || fees[best.shop] === "") && (
              <small>
                {t("Estimate before delivery", "डिलीवरी से पहले अनुमान")}
                <br />
              </small>
            )}
            {best.shop} · {money(best.total)}{" "}
            {size > 0 &&
              qty > 0 &&
              " · " +
                money(best.total / qty / normalized(size, unit)) +
                "/" +
                unitName}
            {offline != null && (
              <h3>
                {diff === 0
                  ? t("Same price", "एक ही कीमत")
                  : diff > 0
                    ? t("Save online", "ऑनलाइन बचत")
                    : t("Save in store", "दुकान में बचत")}{" "}
                {money(Math.abs(diff))}{" "}
                {Math.max(offline, best.total) > 0 &&
                  "(" +
                    Math.round(
                      (100 * Math.abs(diff)) / Math.max(offline, best.total),
                    ) +
                    "%)"}
              </h3>
            )}
          </section>
        )}
        <button className="primary wide sticky">
          {l.items.some((i) => i.id === draft.id)
            ? t("Save changes", "सहेजें")
            : t("Add to list", "सूची में जोड़ें")}
          <ArrowRight />
        </button>
      </form>
    </Sheet>
  );
}
createRoot(document.getElementById("root")).render(
  <LoginGate>
    {(session) => <App key={session.user.uid} {...session} />}
  </LoginGate>,
);
