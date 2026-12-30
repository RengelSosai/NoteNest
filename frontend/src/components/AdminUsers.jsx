const roleLabel = (mode) =>
  mode === "Both" ? "Buyer & Seller" : mode || "Role choice pending";
import React, { useEffect, useRef, useState } from "react";
import api from "../api";
import { Avatar } from "./Profile";
import { VerifiedSeller } from "./Verification";

const date = (ms) =>
  new Date(Number(ms)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const money = (value) => "LKR " + value.toLocaleString("en-US");

export function MemberName({ user, inspect }) {
  return (
    <button
      type="button"
      className="memberName"
      onClick={() => inspect(user.id)}
    >
      {user.name}
      <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="m7 4 6 6-6 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function AccountStatus({ active }) {
  return (
    <span className={active ? "accessState enabled" : "accessState"}>
      {active ? "Active" : "Suspended"}
    </span>
  );
}

function Verification({ user }) {
  if (user.role === "Admin")
    return <span className="memberMeta">Not applicable</span>;
  if (user.verification === "Verified") return <VerifiedSeller />;
  return (
    <span className="memberMeta">
      {user.verification === "Pending"
        ? "Pending review"
        : user.verification || "Unverified"}
    </span>
  );
}

export function UserDirectory({
  users,
  resetRequests = [],
  refresh,
  adminId,
  query,
  setQuery,
  inspect,
  profile,
  send,
}) {
  const term = query.trim().toLowerCase();
  const matches = users
    .filter((u) =>
      [u.name, u.email].some((value) => value.toLowerCase().includes(term)),
    )
    .sort(
      (a, b) =>
        Number(a.role === "Admin") - Number(b.role === "Admin") ||
        a.name.localeCompare(b.name),
    );
  return (
    <div className="userDirectory">
      {resetRequests.length > 0 && <RecoveryQueue requests={resetRequests} refresh={refresh} />}
      <div className="directoryTools">
        <label>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <input
            type="search"
            aria-label="Search users by name or email"
            placeholder="Search by name or email"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <p role="status">
          {matches.length} {matches.length === 1 ? "account" : "accounts"}
        </p>
      </div>
      <div className="directoryList">
        <div className="directoryRow directoryLabels" aria-hidden="true">
          <div>Name and email</div>
          <div>Access</div>
          <div>Seller verification</div>
          <div>Status</div>
          <div>Action</div>
        </div>
        {matches.map((user) => (
          <div className="directoryRow" key={user.id}>
            <div className="directoryPerson">
              <Avatar user={user} />
              <div>
                {user.role !== "Admin" || user.id === adminId ? (
                  <MemberName
                    user={user}
                    inspect={user.role === "Admin" ? profile : inspect}
                  />
                ) : (
                  <b>{user.name}</b>
                )}
                <div className="memberMeta">{user.email}</div>
              </div>
            </div>
            <div className="accessType">
              {user.role === "Admin" ? "Admin" : roleLabel(user.accessMode)}
            </div>
            <div className="memberVerification">
              <Verification user={user} />
            </div>
            <div className="directoryStatus">
              <AccountStatus active={user.active} />
            </div>
            <div className="directoryAction">
              {user.role === "Admin" ? (
                user.id === adminId ? (
                  "You"
                ) : (
                  "—"
                )
              ) : (
                <><button onClick={() => send("toggleMember", { id: user.id })}>
                  {user.active ? "Suspend" : "Enable"}
                </button>{!!user.active && <details><summary>Reset password</summary><form onSubmit={e => {e.preventDefault(); const form=e.currentTarget; if (!window.confirm("Have you independently verified this student's identity?")) return; const password=new FormData(form).get("password"); send("adminResetPassword", {id:user.id,password}); form.reset();}}><label>Temporary password<input name="password" type="password" required minLength={8} autoComplete="new-password" /></label><button type="submit">Reset after identity check</button></form></details>}</>
              )}
            </div>
          </div>
        ))}
        {!matches.length && (
          <p className="noActivity">No accounts match this search.</p>
        )}
      </div>
    </div>
  );
}

function RequestDetails({ item, member, onClose, readResource }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="requestDialog"
      aria-labelledby="requestTitle"
      onClose={onClose}
    >
      <div className="requestTop">
        <small>Request details</small>
        <button type="button" onClick={() => dialog.current.close()}>
          Close
        </button>
      </div>
      <h2 id="requestTitle">{item.title}</h2>
      <dl>
        <dt>Status</dt>
        <dd>
          {item.status === "Open"
            ? item.matchId
              ? "Responded"
              : "Pending"
            : item.status}
        </dd>
        <dt>Requested by</dt>
        <dd>{member.name}</dd>
        <dt>Submitted</dt>
        <dd>{date(item.createdAt)}</dd>
        <dt>Resource type</dt>
        <dd>{item.kind}</dd>
        <dt>Module</dt>
        <dd>
          {[item.code, item.subject].filter(Boolean).join(" · ") ||
            "Unavailable"}
        </dd>
        {item.faculty && (
          <>
            <dt>Faculty</dt>
            <dd>{item.faculty}</dd>
          </>
        )}
        {item.year && item.semester && (
          <>
            <dt>Study period</dt>
            <dd>
              Year {item.year} · Semester {item.semester}
            </dd>
          </>
        )}
      </dl>
      <div className="requestMatch">
        <h3>Linked resource</h3>
        {item.matchId ? (
          <>
            <p>
              {item.matchTitle} ·{" "}
              {item.matchPrice ? money(item.matchPrice) : "Free"}
            </p>
            {item.kind === "Book" ? (
              <p>Physical book for campus pickup.</p>
            ) : (
              <button onClick={() => readResource(item.matchId, item.id)}>
                Read PDF
              </button>
            )}
          </>
        ) : (
          <p>
            {item.hadMatch
              ? "The linked resource is no longer available."
              : "No resource has been linked to this request yet."}
          </p>
        )}
      </div>
    </dialog>
  );
}

function Activity({ title, totalLabel, orders, categories, returnIndex = -1 }) {
  const [selected, select] = useState(returnIndex >= 0 ? 1 : 0);
  const [limit, show] = useState(
    Math.max(5, 5 * Math.ceil((returnIndex + 1) / 5)),
  );
  const [label, rows, empty, onOpen] = categories[selected];
  const amount = orders.reduce((sum, item) => sum + item.amount, 0);
  const paid = orders.filter((o) => o.amount > 0).length;
  return (
    <section className="memberActivity">
      <h2>{title}</h2>
      <div className="activityTotals">
        <div>
          {totalLabel}
          <strong>{money(amount)}</strong>
        </div>
        <div>
          Paid orders<strong>{paid}</strong>
        </div>
        <div>
          Free orders<strong>{orders.length - paid}</strong>
        </div>
      </div>
      <div className="activityChoices" role="group" aria-label={title}>
        {categories.map(([name, items], i) => (
          <button
            key={name}
            aria-pressed={selected === i}
            onClick={() => {
              select(i);
              show(5);
            }}
          >
            {name} ({items.length})
          </button>
        ))}
      </div>
      {!rows.length && <p className="noActivity">{empty}</p>}
      <ul aria-label={label}>
        {rows.slice(0, limit).map((item) => {
          const price = item.amount ?? item.price;
          return (
            <li key={item.id}>
              <div>
                <b>{item.title}</b>
                <div className="memberMeta">
                  {[
                    item.code,
                    item.kind,
                    date(item.createdAt),
                    onOpen &&
                      (item.status === "Open"
                        ? item.matchId
                          ? "Responded"
                          : "Pending"
                        : item.status),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
              {onOpen ? (
                <button
                  type="button"
                  className="openRequest"
                  aria-haspopup="dialog"
                  aria-label={"Open request " + item.title}
                  onClick={() => onOpen(item)}
                >
                  Open <span aria-hidden="true">›</span>
                </button>
              ) : (
                <div className="activityResult">
                  {price != null && <b>{price ? money(price) : "Free"}</b>}
                  {item.status && (
                    <div className="memberMeta">
                      {item.status === "Open"
                        ? item.matchId
                          ? "Responded"
                          : "Pending"
                        : item.status}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > limit && (
        <button onClick={() => show(limit + 5)}>
          Show more ({rows.length - limit} left)
        </button>
      )}
    </section>
  );
}

export function MemberDetails({ id, readResource, initialRequestId }) {
  const [requestId, setRequestId] = useState(initialRequestId);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    api("admin/members/" + encodeURIComponent(id))
      .then((result) => {
        if (current) setData(result);
      })
      .catch((err) => {
        if (current) setError(err.message);
      });
    return () => {
      current = false;
    };
  }, [id, attempt]);
  if (error)
    return (
      <p role="alert">
        {error}{" "}
        <button
          onClick={() => {
            setError("");
            retry(attempt + 1);
          }}
        >
          Try again
        </button>
      </p>
    );
  if (!data) return <p role="status">Loading user details…</p>;
  const { member, orders, listings, requests } = data;
  const request = requests.find((r) => r.id === requestId);
  const bought = orders.filter((order) => order.asBuyer);
  const sold = orders.filter((order) => !order.asBuyer);
  return (
    <div className="memberPage">
      <section className="memberOverview">
        <div className="memberBanner">
          <Avatar user={member} />
          <div className="memberIdentity">
            <h2>{member.name}</h2>
            <div>{member.email}</div>
            <div className="memberBadges">
              <AccountStatus active={member.active} />{" "}
              <Verification user={member} />
            </div>
          </div>
          <div className="memberSince">
            {roleLabel(member.accessMode)}
            <div className="memberMeta">Joined {date(member.createdAt)}</div>
          </div>
        </div>
        <dl>
          <div>
            <dt>Faculty</dt>
            <dd>{member.faculty || "Not added"}</dd>
          </div>
          <div>
            <dt>Degree programme</dt>
            <dd>{member.programme || "Not added"}</dd>
          </div>
          <div>
            <dt>Academic year</dt>
            <dd>
              {member.academicYear
                ? "Year " + member.academicYear
                : "Not added"}
            </dd>
          </div>
        </dl>
      </section>
      <div className="activityGrid">
        <Activity
          title="Buyer activity"
          returnIndex={requests.findIndex((r) => r.id === initialRequestId)}
          totalLabel="Simulated spend"
          orders={bought}
          categories={[
            [
              "Library",
              bought,
              "No free or paid resources in this library yet.",
            ],
            [
              "Requests",
              requests,
              "No resource requests yet.",
              (item) => setRequestId(item.id),
            ],
          ]}
        />
        <Activity
          title="Seller activity"
          totalLabel="Simulated earnings"
          orders={sold}
          categories={[
            ["Listings", listings, "No current listings."],
            ["Orders", sold, "No orders received yet."],
          ]}
        />
      </div>
      {request && (
        <RequestDetails
          item={request}
          member={member}
          readResource={readResource}
          onClose={() => setRequestId(null)}
        />
      )}
    </div>
  );
}

function RecoveryQueue({requests,refresh}) {
  const [selected,select] = useState(null);
  return <section className="resetQueue" aria-label="Password reset requests">
    <h2>Password reset requests</h2>
    {requests.map(r => <div key={r.requestId} className="resetEntry">
      <div>
        <strong>{r.name}</strong>
        <p>{r.email}</p>
        <small>{r.expires > Date.now() ? "Link created" : r.expires ? "Link expired" : "Awaiting review"}
          {" · "}{new Date(Number(r.createdAt)).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"})}
        </small>
      </div>
      <button onClick={()=>select(r)}>Review reset</button>
    </div>)}
    {selected && <RecoveryReview request={selected} close={()=>{select(null);refresh();}} />}
  </section>;
}

function RecoveryReview({request,close}) {
  const dialog = useRef(null);
  const [checked,setChecked] = useState(false);
  const [ticket,setTicket] = useState(null);
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState("");
  useEffect(()=>{dialog.current.showModal();},[]);
  async function review(action) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const result=await api("admin/recovery",{requestId:request.requestId,action,verified:checked});
      if (action==="dismiss") { close(); return; }
      setTicket(result);
    } catch(e) { setStatus(e.message); }
    finally { setBusy(false); }
  }
  const draft=ticket && "mailto:"+encodeURIComponent(ticket.email).replace("%40","@")+
    "?subject="+encodeURIComponent("Reset your NoteNest password")+
    "&body="+encodeURIComponent("Use this one-time link to choose a new NoteNest password within 15 minutes.\n\n"+
      ticket.link+"\n\nIf you did not request a password reset, ignore this message.");
  return <dialog ref={dialog} onClose={close} className="requestDialog resetDialog" aria-labelledby="resetTitle">
    <div className="requestTop">
      <small>Account recovery</small>
      <button type="button" disabled={busy} onClick={()=>dialog.current.close()}>Close</button>
    </div>
    <h2 id="resetTitle">{ticket ? "Send the reset link" : "Review password reset"}</h2>
    <strong>{request.name}</strong>
    <p>{ticket?.email || request.email}</p>
    {ticket ? <>
      <p>Send this link only to the address above. It works once and expires at{" "}
        {new Date(ticket.expires).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}.
        Closing this window hides the link.</p>
      <label>Private reset link
        <input type="text" readOnly onFocus={e=>e.target.select()} value={ticket.link} />
      </label>
      <div className="resetActions">
        <a className="primary" href={draft}>Open email draft</a>
        <button type="button" onClick={async()=>{
          try { await navigator.clipboard.writeText(ticket.link); setStatus("Link copied."); }
          catch { setStatus("Select the link and copy it manually."); }
        }}>Copy link</button>
      </div>
    </> : <>
      <p>Check the student’s identity independently. Anyone can submit an email address.
        Creating a new link or dismissing this request cancels any previous link.</p>
      <label className="resetConfirm">
        <input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)} />
        I verified the student’s identity.
      </label>
      <div className="resetActions">
        <button type="button" disabled={!checked || busy} className="primary" onClick={()=>review("issue")}>Create reset link</button>
        <button type="button" disabled={busy} onClick={()=>review("dismiss")}>Dismiss request</button>
      </div>
    </>}
    {status && <p role="status">{status}</p>}
  </dialog>;
}
