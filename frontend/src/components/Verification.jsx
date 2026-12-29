import React, { useEffect, useRef, useState } from "react";
import { Form } from "./Common";
import api from "../api";
import NoteReader from "./NoteReader";

export function VerifiedSeller() {
  const [open, setOpen] = useState(false);
  const info = React.useId();
  return (
    <span className="verificationBadge">
      <button
        type="button"
        className="verifiedSeller"
        aria-expanded={open}
        aria-controls={info}
        onClick={() => setOpen((value) => !value)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.stopPropagation();
            setOpen(false);
          }
        }}
      >
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="9" fill="currentColor" />
          <path
            d="m5.6 10 3 3 5.8-6"
            fill="none"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Verified seller
        <svg
          aria-hidden="true"
          width="15"
          height="15"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <circle cx="10" cy="10" r="8.2" />
          <path d="M10 9v5M10 5.5v1.6" strokeLinecap="round" />
        </svg>
      </button>
      <span id={info} className="verificationInfo" role="status">
        {open ? "Student ID checked. Review the preview for accuracy." : ""}
      </span>
    </span>
  );
}

export function VerificationForm({ user, send, switchToSeller }) {
  const [error, setError] = useState("");
  if (user.verification === "Verified")
    return (
      <p>
        Your student ID has been approved. You can publish your own materials in
        Seller mode.
      </p>
    );
  if (user.verification === "Pending")
    return (
      <p>
        Your student ID is awaiting Admin review. Check Notifications for the
        decision.
      </p>
    );
  if (user.role === "Buyer")
    return (
      <div>
        <p>Switch to Seller to submit a sample student ID for approval.</p>
        <button type="button" onClick={switchToSeller}>
          Switch to Seller
        </button>
      </div>
    );
  function validate(input) {
    const file = input.files[0];
    const message = !file
      ? ""
      : file.size > 10 * 1024 * 1024
        ? "The file must be 10 MB or smaller."
        : !/\.(pdf|jpe?g|png)$/i.test(file.name)
          ? "Choose a PDF, JPG or PNG file."
          : "";
    input.setCustomValidity(message);
    setError(message);
  }
  return (
    <Form
      key={user.registration}
      submit="Submit for verification"
      onSend={(f, progress) =>
        send("verify", f, undefined, "ID submitted for admin review.", progress)
      }
    >
      <p className="idHelp">
        Your full name for private ID review is{" "}
        <strong>{user.profile?.fullName || user.name}</strong>. Check that it
        matches the ID. You can update it in Profile before submitting.
      </p>
      <label>
        Registration number
        <input
          name="registration"
          required
          maxLength={90}
          defaultValue={user.registration || ""}
          placeholder="e.g. 2022/ICTS/001"
        />
      </label>
      <label className="studentId">
        Sample student ID
        <span>PDF (1–2 pages), JPG or PNG · Up to 10 MB</span>
        <input
          type="file"
          name="identity"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          onChange={(e) => validate(e.target)}
          required
        />
      </label>
      {error && (
        <p role="alert" className="formError">
          {error}
        </p>
      )}
      <p className="idHelp">
        Use a fictional student ID for testing. Show the university, full name,
        photo and registration number clearly. The local reader looks for ID
        text. The demo uses fictional student records. An admin checks the ID
        before approval. The file is deleted after the decision. A fingerprint
        of approved ID files is kept to detect reuse.
      </p>
    </Form>
  );
}

export function ReviewIdentity({ member, notify, send }) {
  const dialog = useRef(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [card, setCard] = useState(false),
    [record, setRecord] = useState(false);
  const [screen, setScreen] = useState(null);
  useEffect(() => {
    if (!preview) return;
    let active = true;
    api("screenIdentity", { id: member.id, receipt: preview.receipt })
      .then((result) => {
        if (active) setScreen(result);
      })
      .catch(() => {
        if (active)
          setError(
            "Could not complete the ID check. Reopen the latest submission.",
          );
      });
    return () => {
      active = false;
    };
  }, [preview, member.id]);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!preview) return;
    dialog.current.showModal();
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);
  async function review() {
    setBusy(true);
    setReady(false);
    setScreen(null);
    setCard(false);
    setRecord(false);
    setChecked(false);
    setError("");
    try {
      const ticket = await api("identity", { id: member.id });
      const response = await fetch(ticket.url, { cache: "no-store" });
      if (!response.ok)
        throw Error("ID unavailable. Refresh Approvals and try again.");
      const content = await response.blob();
      if (dialog.current)
        setPreview({
          url: URL.createObjectURL(content),
          content,
          type: ticket.type,
          filename: ticket.filename,
          fullName: ticket.fullName,
          registration: ticket.registration,
          receipt: response.headers.get("X-NoteNest-Review"),
        });
    } catch (err) {
      notify(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    setBusy(true);
    const ok = await send(
      "review",
      {
        type: "identity",
        id: member.id,
        confirmed: checked,
        checkedCard: card,
        checkedRecord: record,
        receipt: preview.receipt,
      },
      undefined,
      "ID review confirmed. You can now approve this seller.",
    );
    if (ok) dialog.current?.close();
    else
      setError(
        "Unable to confirm this ID. Close the window and reopen the latest submission.",
      );
    setBusy(false);
  }
  return (
    <>
      <button type="button" disabled={busy} onClick={review}>
        {busy ? "Opening…" : "Review ID"}
      </button>
      <dialog
        ref={dialog}
        className="idReview"
        aria-label="Student ID review"
        onClose={() => setPreview(null)}
      >
        {preview && (
          <>
            <div className="idReviewHeading">
              <div>
                <small>Private review · Full name</small>
                <h2>{preview.fullName}</h2>
                <p>Registration number · {preview.registration}</p>
                {member.name !== preview.fullName && (
                  <p>Display name · {member.name}</p>
                )}
              </div>
              <button type="button" onClick={() => dialog.current.close()}>
                Close
              </button>
            </div>
            {preview.type === "application/pdf" ? (
              <NoteReader identity={preview} onProofReady={setReady} />
            ) : (
              <img
                src={preview.url}
                alt="Sample student ID"
                onLoad={() => setReady(true)}
                onError={() =>
                  setError("Unable to display the ID. Reopen the submission.")
                }
              />
            )}
            <a href={preview.url} target="_blank" rel="noreferrer">
              Open {preview.filename.split(".").pop().toUpperCase()} in a new
              tab
            </a>
            <IdentityResults result={screen} />
            <label className="reviewCheck">
              <input
                type="checkbox"
                disabled={!ready || busy}
                checked={card}
                onChange={(e) => setCard(e.target.checked)}
              />
              I checked the university name, photo, card layout and any signs of
              editing.
            </label>
            <label className="reviewCheck">
              <input
                type="checkbox"
                disabled={!ready || busy}
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
              />
              I checked that the full name and registration number match this
              ID.
            </label>
            <label className="reviewCheck">
              <input
                type="checkbox"
                disabled={!ready || busy || !screen || screen.blocked}
                checked={record}
                onChange={(e) => setRecord(e.target.checked)}
              />
              I matched the details to a trusted student record and resolved any
              warnings (use a fictional record for this demo).
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              className="primary"
              type="button"
              disabled={
                !preview.receipt ||
                !ready ||
                !checked ||
                !card ||
                !record ||
                !screen ||
                screen.blocked ||
                busy
              }
              onClick={confirm}
            >
              Confirm ID review
            </button>
          </>
        )}
      </dialog>
    </>
  );
}

export function PermissionReview({ listing, send, back }) {
  const [receipt, setReceipt] = useState(null);
  const [checked, setChecked] = useState(false);
  const [resale, setResale] = useState(false);
  const [busy, setBusy] = useState(false);
  const paid = listing.price > 0;
  const missing = paid && !listing.resaleConfirmed;
  async function confirm() {
    setBusy(true);
    const ok = await send("review", {
      type: "permission",
      id: listing.id,
      receipt,
      confirmed: checked,
      resale,
    });
    setBusy(false);
    if (ok) back();
  }
  return (
    <>
      <h2>{listing.title}</h2>
      <p>
        {listing.kind} · {paid ? "LKR " + listing.price : "Free"}
      </p>
      <p>
        Check that the paper has been officially released and the rights
        holder’s permission covers this paper and its distribution on NoteNest.
      </p>
      {paid && (
        <p className={missing ? "reviewNeeded" : "reviewDone"}>
          {missing
            ? "The seller has not confirmed paid resale. Reject this submission and ask the seller to resubmit with explicit permission."
            : "The seller confirmed permission for paid resale."}
        </p>
      )}
      <NoteReader id={listing.id} proof onProofReady={setReceipt} />
      {!missing && (
        <div className="reviewPanel">
          <label className="reviewCheck">
            <input
              type="checkbox"
              disabled={!receipt || busy}
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            I reviewed the written permission and verified that it allows
            distribution of this released paper.
          </label>
          {paid && (
            <label className="reviewCheck">
              <input
                type="checkbox"
                disabled={!receipt || busy}
                checked={resale}
                onChange={(e) => setResale(e.target.checked)}
              />
              The permission explicitly allows paid resale.
            </label>
          )}
          <button
            className="primary"
            type="button"
            disabled={!receipt || !checked || (paid && !resale) || busy}
            onClick={confirm}
          >
            Confirm permission review
          </button>
        </div>
      )}
    </>
  );
}

function IdentityResults({ result }) {
  if (!result)
    return (
      <p role="status">
        Checking the ID for duplicate details and readable text…
      </p>
    );
  if (result.duplicate)
    return (
      <p role="alert" className="formError">
        A matching registration or file is already in use. Approval is blocked.
        Check the student record before rejecting.
      </p>
    );
  if (result.blocked)
    return (
      <p className="formError" role="alert">
        {
          {
            missing: "Registration number missing from the student list.",
            mismatch: "The name does not match the student list.",
            ambiguous: "More than one student record matches this number.",
            unavailable:
              "The student list could not be read. Check the file and reopen the ID.",
          }[result.register]
        }{" "}
        Approval is blocked until this is resolved.
      </p>
    );
  const checks = [
    ["institution", "University of Vavuniya"],
    ["student", "Student card heading"],
    ["registration", "Registration number"],
    ["fullName", "Full name"],
  ];
  const missing = checks
    .filter(([key]) => !result[key])
    .map(([, label]) => label);
  return (
    <div className="identitySignals" role="status">
      <b>
        {result.status === "consistent"
          ? "Card text matches the submitted details"
          : result.status === "unavailable"
            ? "Local text reader unavailable"
            : result.status === "unreadable"
              ? "No readable text detected"
              : "Check possible ID mismatches"}
      </b>
      {result.status === "check" && (
        <p>Could not match {missing.join(", ")}.</p>
      )}
      <p>
        {result.register === "matched"
          ? result.demoRegister
            ? "Name and number match a fictional demo record."
            : "Name and number match the private student list."
          : "No matching demo record. Check the student record manually."}
      </p>
      <p>
        Text checks can miss characters and cannot prove authenticity. Compare
        the card with a trusted record. If you cannot verify it, close this
        window and reject with a reason.
      </p>
    </div>
  );
}
