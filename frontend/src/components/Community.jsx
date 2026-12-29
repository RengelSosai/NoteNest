import React, { useState, useEffect } from "react";
import api from "../api";

export function RatingSummary({ item }) {
  const n = Number(item.reviewCount) || 0;
  return (
    <span className="ratingSummary">
      {n ? (
        <>
          <span aria-hidden="true">★ </span>
          {Number(item.rating).toFixed(1)} / 5 · {n}{" "}
          {n === 1 ? "review" : "reviews"}
        </>
      ) : (
        "No reviews yet"
      )}
    </span>
  );
}

export function ResourceReviews({
  item,
  send,
  buyer = false,
  downloadStarted,
}) {
  const [expanded, expand] = useState(false);
  const [version, reload] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [saving, save] = useState(false);
  const [posted, markPosted] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    let current = true;
    setError("");
    api("catalogue/" + item.id + "/reviews")
      .then((result) => {
        if (current) setData(result);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [expanded, item.id, version]);
  // Browser attachment downloads have no completion callback. Wait for the server receipt
  // only while the buyer is looking at this review panel.
  useEffect(() => {
    if (
      !expanded ||
      !buyer ||
      item.price ||
      !data ||
      data.eligible ||
      error ||
      downloadStarted?.id !== item.id
    )
      return;
    const age = Date.now() - downloadStarted.time;
    if (age > 90000) return;
    const timeout = window.setTimeout(
      () => reload((n) => n + 1),
      age < 4000 ? 700 : 3500,
    );
    return () => window.clearTimeout(timeout);
  }, [expanded, buyer, item.id, item.price, data, error, downloadStarted]);
  const own = data?.reviews.find((row) => row.mine);
  const summary = data
    ? {
        reviewCount: data.reviews.length,
        rating:
          data.reviews.reduce((n, r) => n + r.stars, 0) /
          Math.max(1, data.reviews.length),
      }
    : item;
  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    save(true);
    setError("");
    try {
      if (
        await send("rate", {
          id: item.id,
          stars: Number(form.get("stars")),
          comment: form.get("comment"),
        })
      ) {
        markPosted(true);
        reload((n) => n + 1);
      } else
        setError(
          "Your review could not be saved. Check your access and try again.",
        );
    } finally {
      save(false);
    }
  }
  return (
    <details
      className="resourceReviews"
      onToggle={(event) => expand(event.currentTarget.open)}
    >
      <summary>
        Student reviews <RatingSummary item={summary} />
      </summary>
      {error && (
        <p role="alert">
          {error}{" "}
          <button type="button" onClick={() => reload((n) => n + 1)}>
            Retry
          </button>
        </p>
      )}
      {expanded && !data && !error && <p role="status">Loading reviews…</p>}
      {data && (
        <>
          {data.eligible && send ? (
            <form
              key={own?.createdAt || "new"}
              onSubmit={submit}
              onChange={() => markPosted(false)}
            >
              <fieldset className="scoreChoices">
                <legend>
                  {own ? "Update your rating" : "Rate this resource"}
                </legend>
                {[1, 2, 3, 4, 5].map((score) => (
                  <label key={score}>
                    <input
                      type="radio"
                      name="stars"
                      value={score}
                      defaultChecked={score === own?.stars}
                      required
                      aria-label={score + (score === 1 ? " star" : " stars")}
                    />
                    <span>{score} ★</span>
                  </label>
                ))}
              </fieldset>
              <label>
                Write a review (optional)
                <textarea
                  name="comment"
                  maxLength={500}
                  rows={3}
                  defaultValue={own?.feedback || ""}
                  placeholder="What helped you study?"
                />
              </label>
              <p>
                Reviews are public. Leave out personal details and exam answers.
              </p>
              <button className="primary" disabled={saving}>
                {saving ? "Saving…" : own ? "Update review" : "Post review"}
              </button>
              {posted && (
                <p role="status" className="reviewSaved">
                  Your review has been saved.
                </p>
              )}
            </form>
          ) : (
            <p>
              Students can review after downloading a free PDF while signed in
              or completing a simulated purchase.
              {buyer && !Number(item.price) && item.kind !== "Book" && (
                <button onClick={() => reload((n) => n + 1)}>
                  Check download
                </button>
              )}
            </p>
          )}
          {data.reviews.map((entry, index) => (
            <div className="studentReview" key={index}>
              <b>{entry.mine ? "Your review" : "Student"}</b>{" "}
              <strong>★ {entry.stars} / 5</strong>
              <time>
                {new Date(Number(entry.createdAt)).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </time>
              {entry.feedback && <p>{entry.feedback}</p>}
            </div>
          ))}
        </>
      )}
    </details>
  );
}

const fmt = (n) => Number(n).toLocaleString("en-GB");
const cash = (n) => "LKR " + fmt(n);
function Trend({ months, metric, title }) {
  const max = Math.max(1, ...months.map((m) => m[metric]));
  return (
    <div className="chartBox">
      <h3>{title}</h3>
      <div className="monthlyBars">
        {months.map((m) => {
          const date = new Date(m.label + "-01T00:00:00Z");
          return (
            <div key={m.label}>
              <b>{fmt(m[metric])}</b>
              <div className="barSlot" aria-hidden="true">
                <div style={{ height: (100 * m[metric]) / max + "%" }} />
              </div>
              <time dateTime={m.label}>
                {date.toLocaleDateString("en-GB", {
                  month: "short",
                  timeZone: "UTC",
                })}
              </time>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminAnalytics({ data }) {
  if (!data) return null;
  const { members, downloads, revenue, popular, months } = data;
  return (
    <div className="adminStats">
      <div className="statTotals">
        <div>
          Student accounts<b>{fmt(members)}</b>
        </div>
        <div>
          Total downloads<b>{fmt(downloads)}</b>
        </div>
        <div>
          Simulated revenue<b>{cash(revenue)}</b>
        </div>
      </div>
      <div className="chartGrid">
        <div className="chartBox moduleChart">
          <h3>Most downloaded modules</h3>
          {!popular.length && (
            <p>Module rankings appear after the first download.</p>
          )}
          {popular.map((m) => (
            <div key={m.code} className="moduleRank">
              <div>
                <b>{m.code}</b> · {m.subject} <strong>{fmt(m.total)}</strong>
              </div>
              <div className="rankTrack" aria-hidden="true">
                <div
                  style={{ width: (100 * m.total) / popular[0].total + "%" }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="trendGroup">
          <Trend
            title="New student accounts"
            months={months}
            metric="members"
          />
          <Trend
            title="Simulated sales (LKR)"
            months={months}
            metric="revenue"
          />
        </div>
      </div>
      <p>
        Totals cover all time. Each student account counts once, even with both
        roles. Monthly charts show the last six months including this month.
        Sales use demo funds.
      </p>
    </div>
  );
}
