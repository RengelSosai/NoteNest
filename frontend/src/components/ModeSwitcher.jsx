import React from "react";

export default function ModeSwitcher({ mode, busy, onSwitch }) {
  return (
    <div className="modeSwitcher" role="group" aria-label="Switch account mode">
      {["Buyer", "Seller"].map((role) => (
        <button
          key={role}
          type="button"
          disabled={busy}
          aria-pressed={mode === role}
          title={mode === role ? role + " mode" : "Switch to " + role}
          onClick={() => {
            if (mode !== role) onSwitch(role);
          }}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {role === "Buyer" ? (
              <path d="M5 7h14l1.5 14h-17L5 7ZM9 10V6a3 3 0 0 1 6 0v4" />
            ) : (
              <path d="M4 11v10h16V11 M3 8l2-5h14l2 5v1a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V8Zm6 1 1-6m5 6-1-6m-4 18v-6h4v6" />
            )}
          </svg>
          {role}
        </button>
      ))}
    </div>
  );
}
