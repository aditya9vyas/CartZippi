import React, { useState, useRef, useEffect } from "react";
const max = 52000;
const photo = /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i;
const voice = /^data:audio\/(?:webm|mp4|ogg);base64,[a-z0-9+/=]+$/i;
function attachment(value, t) {
  if (photo.test(value))
    return <img alt={t("Shared photo", "साझा तस्वीर")} src={value} />;
  if (voice.test(value)) return <audio controls preload="none" src={value} />;
}
async function compress(file) {
  if (!file.type.startsWith("image/") || file.size > 15000000) throw Error();
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    for (let limit = 960; limit >= 240; limit *= 0.75) {
      const scale = Math.min(1, limit / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas
        .getContext("2d")
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL("image/jpeg", 0.68);
      if (result.length <= max) return result;
    }
    throw Error();
  } finally {
    image.close();
  }
}
export function FamilyUpdate({ t, uid, display, data, publish }) {
  const [text, setText] = useState(""),
    [media, setMedia] = useState(""),
    [busy, setBusy] = useState(false),
    [msg, note] = useState(""),
    [recording, record] = useState(false);
  const current = useRef(null),
    live = useRef(true);
  const updates = Object.entries(data.updates || {})
    .filter(
      ([id, v]) =>
        data.members.includes(id) &&
        typeof v?.text === "string" &&
        typeof v.media === "string",
    )
    .sort((a, b) => b[1].at?.seconds - a[1].at?.seconds);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      current.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  const failed = () =>
    note(
      t(
        "Could not attach this file. Try a smaller photo or a shorter recording.",
        "छोटी तस्वीर या छोटी रिकॉर्डिंग का प्रयास करें।",
      ),
    );
  async function start() {
    setBusy(true);
    note("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!live.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      current.current = stream;
      const rec = new MediaRecorder(stream, { audioBitsPerSecond: 24000 }),
        parts = [];
      const finish = () => {
        if (rec.state !== "inactive") rec.stop();
        stream.getTracks().forEach((track) => track.stop());
      };
      const timer = setTimeout(finish, 8000);
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.onstop = () => {
        clearTimeout(timer);
        finish();
        if (!live.current) return;
        record(false);
        const blob = new Blob(parts, { type: rec.mimeType.split(";")[0] });
        if (!blob.size || blob.size > 38000) return failed();
        const reader = new FileReader();
        reader.onload = () =>
          voice.test(reader.result) ? setMedia(reader.result) : failed();
        reader.onerror = failed;
        reader.readAsDataURL(blob);
      };
      rec.start();
      record(() => finish);
    } catch {
      current.current?.getTracks().forEach((track) => track.stop());
      failed();
    } finally {
      setBusy(false);
    }
  }
  async function send(value) {
    setBusy(true);
    note("");
    try {
      await publish(value);
      if (value) {
        setMedia("");
        setText("");
      }
      note(
        value
          ? t("Shared with family", "परिवार के साथ साझा किया")
          : t("Update deleted", "संदेश हटाया"),
      );
    } catch {
      note(
        t(
          "Could not save. Check your connection or free up space.",
          "सहेजा नहीं गया। कनेक्शन या उपलब्ध जगह जाँचें।",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      className="family-updates"
      onToggle={(e) => {
        if (!e.currentTarget.open && recording) recording();
      }}
    >
      <summary>
        {t("Family updates", "परिवार के संदेश")} · {updates.length}
      </summary>
      {updates.map(([id, v]) => (
        <section key={id}>
          <b>{display(id)}</b>{" "}
          <small>{v.at?.toDate?.().toLocaleString("en-IN")}</small>
          <p>
            {v.text.split(/(https:\/\/[^\s]+)/g).map((part, i) =>
              i % 2 ? (
                <a key={i} href={part} target="_blank" rel="noreferrer">
                  {part} ↗
                </a>
              ) : (
                part
              ),
            )}
          </p>
          {attachment(v.media, t)}
          {id === uid && (
            <button className="link" disabled={busy} onClick={() => send(null)}>
              {t("Delete my update", "मेरा संदेश हटाएँ")}
            </button>
          )}
        </section>
      ))}
      <p>
        {t(
          "One update per person. All current and future group members can see it. Hide personal details on bills before attaching a photo.",
          "हर व्यक्ति का एक संदेश। वर्तमान और नए सदस्य देख सकते हैं। बिल की निजी जानकारी छिपाएँ।",
        )}
      </p>
      <textarea
        aria-label="Family message"
        maxLength={500}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("Message or product link", "संदेश या उत्पाद लिंक")}
      />
      <div className="line">
        <label className="secondary upload">
          {t("Photo or bill", "फोटो या बिल")}
          <input
            type="file"
            accept="image/*"
            disabled={busy || !!recording}
            onChange={async (e) => {
              const file = e.target.files[0];
              e.target.value = "";
              if (!file) return;
              setBusy(true);
              note("");
              try {
                setMedia(await compress(file));
              } catch {
                failed();
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        {window.MediaRecorder && navigator.mediaDevices?.getUserMedia && (
          <button className="link" disabled={busy} onClick={recording || start}>
            {recording
              ? t("Stop recording", "रिकॉर्डिंग रोकें")
              : t("Voice · 8s", "आवाज़ · 8 सेकंड")}
          </button>
        )}
      </div>
      {media && (
        <section>
          {attachment(media, t)}
          <button className="link" onClick={() => setMedia("")}>
            {t("Discard attachment", "फ़ाइल हटाएँ")}
          </button>
        </section>
      )}
      <p role="status">{msg}</p>
      <button
        className="primary wide"
        disabled={busy || !!recording || (!text.trim() && !media)}
        onClick={() => send({ text: text.trim(), media })}
      >
        {data.updates?.[uid]
          ? t("Replace my update", "संदेश बदलें")
          : t("Share update", "संदेश साझा करें")}
      </button>
    </details>
  );
}
