import React, { useState, useRef } from "react";
import { logo } from "./Common";
const opposite = (role) => (role === "Seller" ? "Buyer" : "Seller");

export function AccountOptions({ role }) {
  const second = opposite(role);
  return (
    <fieldset key={role} className="accountOptions">
      <legend>Also use this email as a {second}?</legend>
      <label>
        <input type="radio" required name="both" value="yes" />
        Yes, enable Buyer and Seller
      </label>
      <label>
        <input type="radio" required name="both" value="no" />
        No, {role} only
      </label>
      <p>
        One email and password. You can add the other role later in Profile.
      </p>
    </fieldset>
  );
}
export function ChooseAccess({ user, send, toast }) {
  const [busy, setBusy] = useState(false);
  return (
    <main className="accessPrompt">
      {logo}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const both = new FormData(e.currentTarget).get("both") === "yes";
          await send("access", { both });
          setBusy(false);
        }}
      >
        <h1>Choose your roles</h1>
        <p>
          Signed in as {user.role} with {user.email}. Your existing profile and
          activity will stay on this account.
        </p>
        <AccountOptions role={user.role} />
        {toast}
        <button disabled={busy} className="primary">
          Continue
        </button>
        <button type="button" onClick={() => send("logout", {})}>
          Sign out
        </button>
      </form>
    </main>
  );
}
// Keep the pending request or upload until the student agrees to enable the other role.
export function ContinueWithRole({ user, mode, send, cancel, toast, code }) {
  const [busy, setBusy] = useState(false);
  const enabled = user.access === "Both";
  const selling = mode === "Seller";
  return (
    <main className="accessPrompt">
      {logo}
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          try {
            if (!enabled && !(await send("access", { both: true }))) return;
            await send("mode", { role: mode });
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1>
          {enabled ? "Switch to " : "Add "}
          {mode} access?
        </h1>
        <p>
          {selling
            ? "Use Seller access to upload notes. An admin must verify your student ID before you can publish."
            : "Use Buyer access to request or get study materials" +
              (code ? " for " + code : "") +
              ". Requests are free."}
        </p>
        <p>You’ll keep your current email, profile and {user.role} access.</p>
        {toast}
        <button className="primary" disabled={busy}>
          {enabled ? "Switch to " : "Add "}
          {mode} and continue
        </button>
        <button type="button" disabled={busy} onClick={cancel}>
          Stay in {user.role} mode
        </button>
      </form>
    </main>
  );
}

export function AddRole({ user, send }) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const role = opposite(user.role);
  return (
    <div className="addRole">
      <b>{user.role} only</b>
      {open ? (
        <>
          <p>
            Add {role} to this account with the same email and password?{" "}
            {role === "Seller" &&
              "You will need ID verification before listing resources."}
          </p>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await send(
                "access",
                { both: true },
                undefined,
                role + " enabled. Use the switch at the top to change roles.",
              );
              setBusy(false);
            }}
          >
            Yes, add {role}
          </button>
          <button disabled={busy} onClick={() => setOpen(false)}>
            Cancel
          </button>
        </>
      ) : (
        <button onClick={() => setOpen(true)}>Add {role} role</button>
      )}
    </div>
  );
}

export function ReasonButton({ action, id, subject, send, next }) {
  const dialog = useRef(null),
    field = useRef(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const report = action === "report";
  const title = report ? "Report" : "Reject";
  const type =
    action === "verifyDecision"
      ? "seller verification"
      : action === "approve"
        ? "paper"
        : "material";
  return (
    <>
      <button
        type="button"
        className={report ? "" : "rejectAction"}
        onClick={() => {
          setError("");
          field.current.value = "";
          dialog.current.showModal();
          field.current.focus();
        }}
      >
        {title}
      </button>
      <dialog
        className="actionDialog"
        aria-label={title + " " + type}
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const reason = field.current.value.trim();
            if (!reason) {
              setError("Enter a reason before continuing.");
              field.current.focus();
              return;
            }
            if (busy) return;
            setBusy(true);
            setError("");
            const done = await send(
              action,
              { id, reason, ok: false },
              next,
              report
                ? "Report submitted for review."
                : "Rejected. The seller has been notified.",
            );
            if (done) dialog.current?.close();
            else
              setError(
                "Unable to submit. Close this window to see the details and refresh the list.",
              );
            setBusy(false);
          }}
        >
          <h2>
            {title} {type}
          </h2>
          <p>
            <strong>{subject}</strong>
          </p>
          <p>
            {report
              ? "Describe the error, copyright concern or academic integrity issue."
              : action === "verifyDecision"
                ? "The seller will receive your reason and can submit another ID. The current ID file will be deleted."
                : "Explain what the seller needs to correct before resubmitting."}
          </p>
          <label>
            {report ? "Reason for report" : "Reason for rejection"}
            <textarea
              ref={field}
              maxLength={180}
              rows={4}
              name="reason"
              required
              placeholder={
                report
                  ? "Describe the issue"
                  : "Give a clear reason without private details"
              }
              onChange={() => setError("")}
            />
          </label>
          {error && (
            <p className="formError" role="alert">
              {error}
            </p>
          )}
          <div className="dialogActions">
            <button
              type="button"
              disabled={busy}
              onClick={() => dialog.current.close()}
            >
              Cancel
            </button>
            <button type="submit" disabled={busy} className="primary">
              {busy
                ? "Submitting…"
                : report
                  ? "Send report"
                  : "Confirm rejection"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
