import React, { useState } from "react";
import { Check, ChevronDown, Minus, Plus } from "lucide-react";

export function FamilyItem({
  entry: i,
  members,
  display,
  uid,
  t,
  modify,
  issue,
}) {
  const [expanded, expand] = useState(false);
  const suggested = typeof i.suggestion === "string" && i.suggestion;
  function change(fields) {
    return modify((items) =>
      items.map((x) => (x.id === i.id ? { ...x, ...fields } : x)),
    ).catch(issue);
  }
  function decide(accept) {
    modify((items) =>
      items.map((x) =>
        x.id === i.id && x.suggestion === suggested
          ? {
              ...x,
              suggestion: "",
              decision: accept ? "accepted" : "declined",
              previous: x.name,
              alternative: suggested,
              name: accept ? suggested : x.name,
              done: false,
            }
          : x,
      ),
    ).catch(issue);
  }
  return (
    <div className="family-item">
      <div className="line">
        <button
          className="grow start"
          aria-pressed={i.done}
          onClick={() => change({ done: !i.done })}
        >
          <span className={"tick " + (i.done ? "checked" : "")}>
            {i.done && <Check />}
          </span>
          <strong className={i.done ? "strike" : ""}>
            {i.name} × {i.qty}
          </strong>
        </button>
        <button
          className="link"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {t("Details", "विवरण")}
          <ChevronDown />
        </button>
      </div>
      {members.includes(i.assignee) && (
        <small>
          {t("Assigned to", "ज़िम्मेदारी")} · {display(i.assignee)}
        </small>
      )}
      {i.note && <p>{i.note}</p>}
      {suggested && (
        <div className="summary">
          <b>
            {t("Suggested replacement", "विकल्प")} · {suggested}
          </b>
          {i.proposer === uid ? (
            <small>
              {t("Waiting for another member", "दूसरे सदस्य के जवाब का इंतज़ार")}
            </small>
          ) : (
            <div className="line">
              <button onClick={() => decide(true)}>
                {t("Approve", "स्वीकार करें")}
              </button>
              <button onClick={() => decide(false)}>
                {t("Decline", "मना करें")}
              </button>
            </div>
          )}
        </div>
      )}
      {i.decision === "accepted" && (
        <small>
          {t("Replaced", "बदला गया")} · {String(i.previous)}
        </small>
      )}
      {i.decision === "declined" && (
        <small>
          {t("Declined", "अस्वीकार")} · {String(i.alternative)}
        </small>
      )}
      {expanded && (
        <section>
          <div className="line">
            <span>{t("Quantity", "मात्रा")}</span>
            <div className="counter">
              <button
                aria-label="Decrease shared quantity"
                disabled={i.qty <= 1}
                onClick={() => change({ qty: i.qty - 1 })}
              >
                <Minus />
              </button>
              {i.qty}
              <button
                aria-label="Increase shared quantity"
                disabled={i.qty >= 999}
                onClick={() => change({ qty: i.qty + 1, done: false })}
              >
                <Plus />
              </button>
            </div>
          </div>
          <label>
            {t("Assign item", "सामान सौंपें")}
            <select
              value={members.includes(i.assignee) ? i.assignee : ""}
              onChange={(e) => change({ assignee: e.target.value })}
            >
              <option value="">{t("Anyone", "कोई भी")}</option>
              {members.map((m) => (
                <option value={m} key={m}>
                  {display(m)}
                </option>
              ))}
            </select>
          </label>
          <button
            className="link"
            aria-pressed={i.staple === true}
            onClick={() => change({ staple: i.staple !== true })}
          >
            {i.staple === true
              ? t("Remove from shared pantry", "साझा पैंट्री से हटाएँ")
              : t("Keep in shared pantry", "साझा पैंट्री में रखें")}
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                suggestion = f.get("suggestion").trim();
              const update = { note: f.get("note").trim() };
              if (suggestion)
                Object.assign(update, {
                  suggestion,
                  proposer: uid,
                  decision: "",
                  done: false,
                });
              change(update);
              expand(false);
            }}
          >
            <label>
              {t("Shared note", "संदेश")}
              <input name="note" maxLength={300} defaultValue={i.note} />
            </label>
            <label>
              {t("Suggest a replacement", "विकल्प सुझाएँ")}
              <input name="suggestion" maxLength={140} />
            </label>
            <button className="secondary wide">
              {t("Save details", "सहेजें")}
            </button>
          </form>
          <button
            className="danger wide"
            onClick={() => {
              if (confirm(t("Delete this shared item?", "साझा सामान हटाएँ?")))
                modify((items) => items.filter((x) => x.id !== i.id)).catch(
                  issue,
                );
            }}
          >
            {t("Delete item", "सामान हटाएँ")}
          </button>
        </section>
      )}
    </div>
  );
}
