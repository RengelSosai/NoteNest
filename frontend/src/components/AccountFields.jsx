import React, { useState } from "react";
import {
  emailIssue,
  passwordIssue,
  passwordHint,
} from "../../../shared/accountValidation";

// Validate the fields present in this step. Confirmation stays in the browser.
function problems(form, accountEmail) {
  const values = Object.fromEntries(new FormData(form));
  const issues = {};
  if ("email" in values) issues.email = emailIssue(values.email);
  if ("current" in values) issues.current = passwordIssue(values.current);
  const newPassword = "confirmPassword" in values;
  if ("password" in values) {
    issues.password = passwordIssue(
      values.password,
      newPassword,
      values.email ?? accountEmail,
    );
    if (values.current && values.current === values.password)
      issues.password = "Choose a different new password.";
  }
  if (newPassword && values.password !== values.confirmPassword)
    issues.confirmPassword = "Passwords do not match.";
  return issues;
}

export function useAccountValidation(accountEmail, clearError) {
  const [issues, setIssues] = useState({});
  return {
    issues,
    clear: () => setIssues({}),
    onInput(event) {
      clearError?.();
      if (Object.keys(issues).length)
        setIssues(problems(event.currentTarget, accountEmail));
    },
    check(form) {
      const next = problems(form, accountEmail);
      setIssues(next);
      const invalid = Object.keys(next).find((key) => next[key]);
      if (invalid) {
        form.elements.namedItem(invalid).focus();
        return false;
      }
      return form.reportValidity();
    },
  };
}

export function FieldIcon({ path }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.7"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export function PasswordField({
  name,
  label,
  issue,
  newPassword = false,
  children,
}) {
  const [visible, show] = useState(false);
  const id = name === "password" ? "memberPassword" : name;
  const hint = newPassword && name === "password";
  return (
    <div className="passwordField">
      <div className="passwordRow">
        <label htmlFor={id}>{label}</label>
        {children}
      </div>
      <div className="entryField">
        <FieldIcon path="M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3m-4 4v3" />
        <input
          type={visible ? "text" : "password"}
          name={name}
          id={id}
          required
          minLength={8}
          placeholder={
            name === "confirmPassword"
              ? "Repeat your password"
              : newPassword
                ? "Choose a password"
                : "Enter your password"
          }
          autoComplete={newPassword ? "new-password" : "current-password"}
          aria-invalid={!!issue}
          aria-describedby={
            issue ? id + "Error" : hint ? "passwordHint" : undefined
          }
        />
        <button
          type="button"
          className="reveal"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => show(!visible)}
        >
          <FieldIcon
            path={
              visible
                ? "M3 3l18 18M10 5q7-1 12 7l-3 4M6 6l-4 6q6 9 14 6"
                : "M2 12Q12-3 22 12 12 27 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
            }
          />
        </button>
      </div>
      {issue ? (
        <p className="fieldIssue" id={id + "Error"} role="alert">
          {issue}
        </p>
      ) : (
        hint && (
          <p className="passwordHint" id="passwordHint">
            {passwordHint}
          </p>
        )
      )}
    </div>
  );
}
