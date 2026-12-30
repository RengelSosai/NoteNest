import React, { useEffect } from "react";
import api from "../api";

export function useNotifications(data, load, page) {
  const { user, alerts } = data || {};
  const member = user && user.access !== "Choose";

  // Watch for new messages in either account mode without replacing form data.
  useEffect(() => {
    if (!member) return;
    let stopped = false,
      checking = false;
    async function checkInbox() {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const inbox = await api("notifications");
        if (stopped || inbox.userId !== user.id) return;
        if (
          user.verification === inbox.verification &&
          alerts.length === inbox.alerts.length &&
          alerts.every(
            (a, i) =>
              a.id === inbox.alerts[i].id &&
              a.readAt === inbox.alerts[i].readAt && a.message === inbox.alerts[i].message,
          )
        )
          return;
        // A new reply may refer to a listing created since the request page opened.
        const previousIds = new Set(alerts.map((a) => a.id));
        if (
          inbox.alerts.some(
            (a) => ["request-match", "request-upload", "material-request", "seller-submitted", "student-joined", "password-reset"].includes(a.kind) && !previousIds.has(a.id),
          )
        ) {
          const updated = await api("state");
          if (
            stopped ||
            updated.user?.id !== user.id ||
            updated.user.role !== user.role
          )
            return;
          load((current) => (current === data ? updated : current));
          return;
        }
        load((current) =>
          current !== data
            ? current
            : {
                ...current,
                user: { ...user, verification: inbox.verification },
                alerts: inbox.alerts,
              },
        );
      } catch {
        // Retain the current page on connection loss and retry when visible.
      } finally {
        checking = false;
      }
    }
    const timer = setInterval(checkInbox, 5000);
    window.addEventListener("online", checkInbox);
    window.addEventListener("focus", checkInbox);
    document.addEventListener("visibilitychange", checkInbox);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("online", checkInbox);
      window.removeEventListener("focus", checkInbox);
      document.removeEventListener("visibilitychange", checkInbox);
    };
  }, [member, data, load]);

  useEffect(() => {
    if (!member || page !== "Notifications") return;
    const ids = alerts
      .filter((a) => !a.readAt)
      .slice(0, 100)
      .map((a) => a.id);
    if (!ids.length) return;
    let saving = false;
    async function markRead() {
      if (document.hidden || saving) return;
      saving = true;
      try {
        const { readAt } = await api("notifications/read", { ids });
        load((current) =>
          current?.user?.id !== user.id
            ? current
            : {
                ...current,
                alerts: current.alerts.map((a) =>
                  ids.includes(a.id) ? { ...a, readAt } : a,
                ),
              },
        );
      } catch {
        // A failed write leaves the badge in place for the next visit.
      } finally {
        saving = false;
      }
    }
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [member, user?.id, page, alerts, load]);
}

function latestDecision(alerts, user) {
  const kind =
    user.verification === "Verified"
      ? "seller-approved"
      : user.verification === "Rejected"
        ? "seller-rejected"
        : null;
  return kind && alerts.find((a) => a.kind === kind);
}

export function DecisionBanner({ alerts, user, open }) {
  const decision = latestDecision(alerts, user);
  if (!decision || decision.readAt) return null;
  const approved = decision.kind === "seller-approved";
  return (
    <div
      className={"decisionBanner" + (approved ? " approved" : "")}
      role="status"
    >
      <strong>
        {approved
          ? "Your seller account has been approved."
          : "Your seller verification was declined."}
      </strong>
      <button onClick={open}>
        View notification <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

export const alertTitles = {
  "request-match": "Your requested material",
  "request-upload": "Request update",
  "student-joined": "New student account",
  "student-login": "Student login",
  "password-reset": "Password reset requested",
  "seller-submitted": "Seller approval requested",
  "material-request": "New material request",
  "module-suggestion": "Seller requested a new module",
  "module-ready": "Module added",
  "duplicate-removed": "Duplicate PDF removed",
  "duplicate-pdf": "Duplicate PDF blocked",
  "seller-approved": "Seller account approved",
  "seller-rejected": "Seller verification declined",
};

export function BuyerLink({alert, user, published, open}) {
  if (user.role !== "Buyer" || alert.kind !== "request-match" || !alert.listingId) return null;
  const item = published.find(x => x.id === alert.listingId);
  return item
    ? <button onClick={() => open(item.id,"Resource")}>{item.kind === "Notes" ? "View notes" : "View material"}</button>
    : <span>Material unavailable</span>;
}

export function Notifications({ alerts, user, goto, viewRequest, canUpload, switchToSeller, published, open }) {
  const latest = latestDecision(alerts, user);

  return (
    <div className="inbox" aria-live="polite" aria-relevant="additions">
      {!alerts.length && <p>You have no notifications yet.</p>}
      {alerts.map((a) => {
        const request = a.kind === "material-request";
        const respond = request && user.role === "Seller" ? () => viewRequest(a) :
          request && user.role === "Buyer" && user.access === "Both" ? () => switchToSeller(a) : null;
        const approved = a.kind === "seller-approved";
        const date = new Date(Number(a.createdAt));
        return (
          <article
            key={a.id}
            className={"inboxMessage" + (approved ? " approved" : ["duplicate-removed","duplicate-pdf","seller-rejected"].includes(a.kind) ? " warning" : "")}
          >
            <div>
              {alertTitles[a.kind] && <strong>{alertTitles[a.kind]}</strong>}
              <time dateTime={date.toISOString()}>
                {date.toLocaleString("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>
              {respond ? <button type="button" className="requestNotice" onClick={respond}>{a.message}</button> :
                <p>{a.message}</p>}
            </div>
            <BuyerLink alert={a} user={user} published={published} open={open} />
            {a.kind === "module-suggestion" && user.role === "Admin" && (
              <button onClick={() => goto("Modules")}>View modules</button>
            )}
            {a.kind === "password-reset" && user.role === "Admin" && (
              <button onClick={() => goto("Users")}>Review requests</button>
            )}
            {a.kind === "seller-submitted" && user.role === "Admin" && (
              <button onClick={() => goto("Approvals")}>View approvals</button>
            )}
            {a.kind === "material-request" && user.role === "Seller" && (
              <button onClick={respond}>{canUpload(a) ? "Upload for this request" : "View request"}</button>
            )}
            {a.kind === "material-request" && user.role === "Buyer" && user.access === "Both" && (
              <button onClick={respond}>Switch to Seller</button>
            )}
            {a === latest &&
              (user.role === "Seller" ? (
                <button onClick={() => goto(approved ? "Upload" : "Dashboard")}>
                  {approved ? "Upload notes" : "Submit ID again"}
                </button>
              ) : (
                user.access === "Both" && (
                  <button onClick={respond}>Switch to Seller</button>
                )
              ))}
          </article>
        );
      })}
    </div>
  );
}
