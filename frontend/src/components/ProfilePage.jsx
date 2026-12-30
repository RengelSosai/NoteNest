import { RecoveryKeySetting } from "./RecoveryKey";
import { AddRole } from "./Access";
import React, { useRef, useState } from "react";
import faculties from "../../../database/faculties.json";
import { Form } from "./Common";
import { PasswordField, useAccountValidation } from "./AccountFields";
import { PhotoEditor } from "./Profile";
import { VerificationForm, VerifiedSeller } from "./Verification";

const icons = {
  edit: "M4 16 16 4l4 4L8 20l-5 1 1-5ZM13 7l4 4",
  personal: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21v-2a7 5 0 0 1 14 0v2",
  academic: "m2 9 10-5 10 5-10 5L2 9Zm4 3v5q6 5 12 0v-5m4-3v7",
  purchased: "M5 7h14l1.5 14h-17L5 7ZM9 10V6a3 3 0 0 1 6 0v4",
  uploaded: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
  saved: "M6 3h12v18l-6-4-6 4z",
  password: "M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3m-4 4v3",
  id: "M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6",
  alerts: "M4 17q2-3 2-7a6 6 0 1 1 12 0q0 4 2 7zM10 20q2 3 4 0",
  signOut: "M10 4H4v16h6M10 12h11m-5-5 5 5-5 5",
  down: "m6 9 6 6 6-6",
};
function Icon({ name }) {
  return (
    <svg
      className="profileIcon"
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}

function Information({ icon, title, values, edit }) {
  return (
    <section className="information">
      <div className="panelHeading">
        <Icon name={icon} />
        <h2>{title}</h2>
        <button
          type="button"
          aria-label={"Edit " + title.toLowerCase()}
          onClick={edit}
        >
          <Icon name="edit" />
        </button>
      </div>
      <dl>
        {values.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || <span>Not added</span>}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function EditProfile({ user, send, message, modal, area }) {
  const data = user.profile;
  const member = user.role !== "Admin";
  const locked = ["Pending", "Verified"].includes(user.verification);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const ok = await send(
      "profile",
      Object.fromEntries(new FormData(e.currentTarget)),
      undefined,
      "Profile saved.",
    );
    setBusy(false);
    setFailed(!ok);
    if (ok) modal.current.close();
  }
  return (
    <form className="editDetails" onSubmit={save}>
      <h2 id="editProfileTitle">
        {area === "academic"
          ? "Academic information"
          : area === "personal"
            ? "Personal information"
            : "Edit profile"}
      </h2>
      {area !== "academic" && (
        <>
          <div className="editPair">
            <label>
              Full name
              <input
                name="fullName"
                required
                maxLength={100}
                defaultValue={data.fullName}
                autoComplete="name"
              />
            </label>
            <label>
              Display name
              <input
                name="name"
                required
                maxLength={100}
                defaultValue={user.name}
              />
            </label>
          </div>
          {member && (
            <p>
              Your display name appears on listings. Admin uses your full name
              to check your student ID. Choose a different display name to keep
              your full name private.
            </p>
          )}
          <label>
            Phone number
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={30}
              defaultValue={data.phone}
              placeholder="Optional"
            />
          </label>
        </>
      )}
      {member && area !== "personal" && (
        <>
          <label>
            Faculty
            <select name="faculty" defaultValue={data.faculty}>
              <option value="">Choose a faculty</option>
              {faculties.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label>
            Degree programme
            <input
              name="programme"
              defaultValue={data.programme}
              maxLength={150}
              placeholder="Your degree programme"
            />
          </label>
          <div className="editPair">
            <label>
              Academic year
              <select name="academicYear" defaultValue={data.academicYear}>
                <option value="">Select year</option>
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    Year {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Registration number
              <input
                name="registration"
                maxLength={90}
                defaultValue={user.registration || ""}
                readOnly={locked}
              />
            </label>
          </div>
          {locked && (
            <p>
              Your registration number is locked while your ID is pending or
              verified.
            </p>
          )}
        </>
      )}
      {failed && message && (
        <p className="formError" role="alert">
          {message}
        </p>
      )}
      <div className="editActions">
        <button
          type="button"
          disabled={busy}
          onClick={() => modal.current.close()}
        >
          Cancel
        </button>
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

function Setting({ icon, title, status, children }) {
  return (
    <details className="accountSetting" name="profileSettings">
      <summary>
        <Icon name={icon} />
        {title}
        {status && (
          <span
            className={
              status === "Verified" ? "statusVerified" : "statusNeutral"
            }
          >
            {status}
          </span>
        )}
        <Icon name="down" />
      </summary>
      <div className="settingBody">{children}</div>
    </details>
  );
}

function Preferences({ user, send }) {
  const { matchAlerts, saleAlerts } = user.profile;
  return (
    <Form
      key={String(matchAlerts) + saleAlerts}
      submit="Save preferences"
      onSend={(f) =>
        send(
          "preferences",
          {
            matchAlerts: f.has("matchAlerts"),
            saleAlerts: f.has("saleAlerts"),
          },
          undefined,
          "Notification preferences saved.",
        )
      }
    >
      <label>
        <input
          type="checkbox"
          name="matchAlerts"
          defaultChecked={matchAlerts}
        />{" "}
        Matches and suggestions for my requests
      </label>
      <label>
        <input type="checkbox" name="saleAlerts" defaultChecked={saleAlerts} />{" "}
        New sales of my study materials
      </label>
      <p className="idHelp">
        These settings apply to new in-app notifications. Verification and
        review updates stay on.
      </p>
    </Form>
  );
}

function ChangePassword({ email, send }) {
  const validation = useAccountValidation(email);
  const [version, resetFields] = useState(0);
  return (
    <Form
      key={version}
      submit="Update password"
      validation={validation}
      onSend={async (f) => {
        const ok = await send(
          "password",
          Object.fromEntries(f),
          undefined,
          "Password updated. Your other devices have been signed out.",
        );
        if (ok) resetFields(version + 1);
        return ok;
      }}
    >
      <PasswordField
        name="current"
        label="Current password"
        issue={validation.issues.current}
      />
      <PasswordField
        name="password"
        label="New password"
        issue={validation.issues.password}
        newPassword
      />
      <PasswordField
        name="confirmPassword"
        label="Confirm new password"
        issue={validation.issues.confirmPassword}
        newPassword
      />
    </Form>
  );
}

export default function ProfilePage({
  user,
  send,
  notify,
  message,
  switchToSeller,
}) {
  const data = user.profile;
  const member = user.role !== "Admin";
  const modal = useRef(null);
  const [area, setArea] = useState("");
  function edit(section) {
    setArea(section);
    modal.current.showModal();
  }
  return (
    <div className={"profilePage" + (member ? "" : " adminProfile")}>
      <div className="profileHero">
        <div className="profileCover">
          <PhotoEditor user={user} send={send} notify={notify} />
          <div className="profileName">
            <h2>{data.fullName}</h2>
            <p>
              {member
                ? [
                    data.faculty || "University of Vavuniya",
                    data.academicYear && "Year " + data.academicYear,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "Administrator"}
            </p>
            {member && user.verification === "Verified" && <VerifiedSeller />}
            <button type="button" onClick={() => edit("all")}>
              <Icon name="edit" />
              Edit profile
            </button>
          </div>
          <img className="profileBooks" src="/books.svg" alt="" />
        </div>
        {member && (
          <dl className="profileStats">
            {["purchased", "uploaded", "saved"].map((key) => (
              <div
                key={key}
                title={
                  key === "purchased"
                    ? "Paid materials in your library"
                    : undefined
                }
              >
                <dt>
                  <Icon name={key} />
                  {key[0].toUpperCase() + key.slice(1)}
                </dt>
                <dd>{data.counts[key]}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div className="profileGrid">
        <Information
          title="Personal information"
          icon="personal"
          edit={() => edit("personal")}
          values={[
            ["Full name", data.fullName],
            ["Display name", user.name],
            ["Email address", user.email],
            ["Phone number", data.phone],
          ]}
        />
        {member && (
          <Information
            title="Academic information"
            icon="academic"
            edit={() => edit("academic")}
            values={[
              ["Faculty", data.faculty],
              ["Degree programme", data.programme],
              [
                "Academic year",
                data.academicYear && "Year " + data.academicYear,
              ],
              ["Registration number", user.registration],
            ]}
          />
        )}
        <section className="profileSettings">
          <h2>Account settings</h2>
          <Setting title="Change password" icon="password">
            <ChangePassword email={user.email} send={send} />
          </Setting>
          {typeof user.passkey==="boolean" && (
            <Setting title="Recovery passkey" icon="password" status={user.passkey?"Enabled":undefined}>
              <RecoveryKeySetting enabled={user.passkey} send={send}/>
            </Setting>
          )}
          {member && (
            <>
              {user.access !== "Both" && <AddRole user={user} send={send} />}
              {user.access !== "Buyer" && (
                <Setting
                  title="Seller verification"
                  icon="id"
                  status={user.verification}
                >
                  <VerificationForm
                    user={user}
                    send={send}
                    switchToSeller={switchToSeller}
                  />
                </Setting>
              )}
              <Setting title="Notification preferences" icon="alerts">
                <Preferences user={user} send={send} />
              </Setting>
            </>
          )}
        </section>
      </div>
      <dialog
        ref={modal}
        aria-labelledby="editProfileTitle"
        className="profileDialog"
        onClose={() => setArea("")}
      >
        {area && (
          <EditProfile
            user={user}
            message={message}
            modal={modal}
            send={send}
            area={area}
          />
        )}
      </dialog>
      <button
        className="profileSignOut"
        type="button"
        onClick={() => send("logout", {}, "")}
      >
        <Icon name="signOut" />
        Sign out
      </button>
    </div>
  );
}
