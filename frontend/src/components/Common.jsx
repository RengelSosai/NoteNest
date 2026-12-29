import React, { useState } from "react";
function Field({
  label,
  name,
  type = "text",
  value,
  optional = false,
  maxMB,
  onChange,
}) {
  function checkSize(event) {
    const input = event.currentTarget;
    const tooLarge = input.files[0]?.size > maxMB * 1024 * 1024;
    input.setCustomValidity(tooLarge ? `Choose a PDF up to ${maxMB} MB.` : "");
    if (tooLarge) {
      // Allow the same filename to be selected again after compression.
      input.value = "";
      input.reportValidity();
    }
    onChange?.(event);
  }
  return (
    <label>
      {label}
      {maxMB && ` · up to ${maxMB} MB`}
      <input
        name={name}
        type={type}
        required={!optional}
        defaultValue={value}
        accept={type === "file" ? "application/pdf" : undefined}
        onChange={maxMB ? checkSize : onChange}
        min={type === "number" ? 0 : undefined}
        minLength={type === "password" ? 8 : undefined}
      />
    </label>
  );
}
function Form({ children, submit, onSend, validation }) {
  const [busy, set] = useState(false);
  const [progress, setProgress] = useState(null);
  return (
    <form
      noValidate={!!validation}
      onInput={validation?.onInput}
      onReset={validation?.clear}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        if (busy || (validation && !validation.check(f))) return;
        const data = new FormData(f);
        if (validation) data.delete("confirmPassword");
        set(true);
        try {
          if (await onSend(data, setProgress)) f.reset();
        } finally {
          setProgress(null);
          set(false);
        }
      }}
    >
      {children}
      {busy && progress !== null && (
        <div className="uploadMeter" role="status">
          <b>
            {progress === 100
              ? "100% uploaded · Checking your file…"
              : progress < 0
                ? "Uploading…"
                : "Uploading · " + progress + "%"}
          </b>
          <progress
            aria-label="File upload"
            max={100}
            value={progress < 0 ? undefined : progress}
          />
        </div>
      )}
      <button className="primary" disabled={busy}>
        {busy ? "Working…" : submit}
      </button>
    </form>
  );
}
const logo = (
  <b className="logo">
    <img src="/nest.svg" width="48" height="42" alt="" />
    Note<span>Nest</span>
  </b>
);
export function PricingAndPermission({ kind, initial, proofLimit, children }) {
  const [price, setPrice] = useState(initial);
  const [proofVersion, changeProof] = useState(0);
  return (
    <>
      <Field
        name="price"
        type="number"
        label="LKR · 0 for free"
        value={initial}
        onChange={(e) => setPrice(e.target.value)}
      />
      {children}
      {kind.includes("paper") && (
        <>
          <p className="idHelp">
            Only officially released papers are allowed. Attach the rights
            holder’s written permission to distribute this paper for Admin
            review.
          </p>
          <Field
            name="proof"
            type="file"
            label="Written permission PDF"
            maxMB={proofLimit}
            onChange={() => changeProof((n) => n + 1)}
          />
        </>
      )}
      {kind.includes("paper") && Number(price) > 0 && (
        <label
          key={[kind, price, proofVersion].join("-")}
          className="rules resaleCheck"
        >
          <input type="checkbox" required name="resale" />I confirm that the
          rights holder’s written permission explicitly allows me to sell this
          paper.
        </label>
      )}
    </>
  );
}
export const policyLink = (
  <a className="policyLink" href="#policy">
    Copyright and Academic Integrity Policy
  </a>
);
const rules = (
  <>
    {policyLink}
    <label className="rules">
      <input required name="agree" type="checkbox" /> I agree to the policy and
      have permission to share or request this material. It contains no leaked
      papers, answers to active assessments or work to submit as my own.
    </label>
  </>
);
export { Field, Form, logo, rules };
