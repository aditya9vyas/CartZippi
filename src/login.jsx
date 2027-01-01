import { OfflineList } from "./offline-list";
import React, { useState, useEffect } from "react";
import { Account, connect } from "./cloud";
import { Languages, LockKeyhole } from "lucide-react";

export function LoginGate({ children }) {
  const [session, setSession] = useState(undefined);
  const [hi, language] = useState(false);
  const [failed, fail] = useState(false);
  const t = (en, hindi) => (hi ? hindi : en);
  useEffect(() => {
    let active = true;
    const stop = connect(
      (user, data) => {
        if (!active) return;
        if (user) fail(false);
        setSession(user ? { user, data } : null);
      },
      () => {
        if (active) {
          fail(true);
          setSession(null);
        }
      },
    );
    return () => {
      active = false;
      stop?.();
    };
  }, []);
  useEffect(() => {
    if (!session) {
      document.body.classList.remove("large");
      document.documentElement.lang = hi ? "hi" : "en";
    }
  }, [hi, session]);
  if (session) return children(session);
  return (
    <main className="login-page">
      <div className="login-panel">
        <section className="login-art">
          <div className="brand">
            <img src="/icon.svg" alt="" />
            <b>
              Cart<span>Zippi</span>
            </b>
          </div>
          <img className="login-basket" src="/basket.webp" alt="" />
          <h2>
            {t("Shop smart.", "स्मार्ट खरीदारी।")}{" "}
            <span>{t("Save more.", "ज़्यादा बचत।")}</span>
          </h2>
          <p>
            {t(
              "Compare prices, plan your next trip and shop together.",
              "कीमतें मिलाएँ, सूची बनाएँ और परिवार के साथ खरीदारी करें।",
            )}
          </p>
        </section>
        <section className="login-content">
          <button className="login-language" onClick={() => language(!hi)}>
            <Languages />
            {t("हिंदी", "English")}
          </button>
          {session === undefined ? (
            <p role="status">
              {t("Checking your session…", "आपका खाता जाँच रहे हैं…")}
            </p>
          ) : (
            <>
              {failed && (
                <p role="alert">
                  {t(
                    "We couldn’t load your account. Check your connection and try again.",
                    "खाता नहीं खुला। इंटरनेट जाँचें और फिर से कोशिश करें।",
                  )}
                </p>
              )}
              <Account user={null} t={t} />
              <OfflineList t={t} />
            </>
          )}
          <small>
            <LockKeyhole />
            {t(
              "Your lists are private until you share them.",
              "आपकी सूचियाँ साझा करने तक निजी रहती हैं।",
            )}
          </small>
          <a href="https://echoqueue-desk.aditya9vyassuas.workers.dev/issue/cartzippi" target="_blank" rel="noopener noreferrer" style={{color:"inherit",fontSize:"14px"}}>{t("Report an issue","समस्या की रिपोर्ट करें")}</a>
        </section>
      </div>
    </main>
  );
}
