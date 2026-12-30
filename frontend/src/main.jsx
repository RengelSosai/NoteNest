import Auth, { RecoveryRoute } from "./components/Auth";
import ActivityHistory, {historyCategory} from "./components/ActivityHistory";
import ApprovalHistory, {approvalDate} from "./components/ApprovalHistory";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Browse,
  ResourceCard,
  TrustGuide,
  requestDefaults,
  pageLabel,
  kinds,
} from "./components/Catalogue";
const money = (n) => (n ? "LKR " + n : "Free");
import api from "./api";
import {
  useNotifications,
  Notifications,
  DecisionBanner,
} from "./components/Notifications";
import { CheckoutPage, Transactions, Receipt } from "./components/Transactions";
import {
  ReasonButton,
  ChooseAccess,
  ContinueWithRole,
} from "./components/Access";
import ModeSwitcher from "./components/ModeSwitcher";
import PublicSite from "./components/PublicSite";
import {
  Field,
  Form,
  logo,
  rules,
  PricingAndPermission,
  policyLink,
} from "./components/Common";
import Site from "./components/Information";
import { Avatar } from "./components/Profile";
import ProfilePage from "./components/ProfilePage";
import { AdminAnalytics, ResourceReviews } from "./components/Community";
import NoteReader, { PreviewHint } from "./components/NoteReader";
import {
  UserDirectory,
  MemberDetails,
  MemberName,
} from "./components/AdminUsers";
import {
  VerificationForm,
  VerifiedSeller,
  ReviewIdentity,
  PermissionReview,
} from "./components/Verification";
import faculties from "../../database/faculties.json";
import pdfLimits from "../../shared/pdfLimitsMB.json";
import ModulePicker, {moduleMatches, ModuleSuggestions, cleanCode, TermFilters, ModuleOptions, inTerm} from "./components/ModulePicker";

function App() {
  const requestForm = React.useRef(null);
  const [requestFilter, setRequestFilter] = useState({});
  const [composerKey, resetComposer] = useState(0);
  const [moduleQuery, setModuleQuery] = useState("");
  const [guestVersion, setGuestVersion] = useState("");
  const [draft, setDraft] = useState(null);
  const [resume, setResume] = useState(null);
  const [libraryTab, setLibraryTab] = useState("All");
  const [userQuery, setUserQuery] = useState("");
  const [restoredRequest, restoreRequest] = useState(null);
  const [switching, setSwitching] = useState(false);
  const [downloadStarted, trackDownload] = useState(null);
  const [limit, setLimit] = useState(12);
  const [data, load] = useState(null),
    [page, setPage] = useState(""),
    [trail, setTrail] = useState([]),
    [{ message, isSuccess, source }, setNotice] = useState({
      message: "",
      isSuccess: false,
    }),
    [choice, pick] = useState(null),
    [filters, setFilters] = useState({}),
    [kind, select] = useState("Notes");
  useNotifications(data, load, page);
  useEffect(() => {
    if (!data) return;
    let stopped = false;
    async function checkMode() {
      try {
        const result = await api("maintenance");
        if (!stopped && (result.maintenance !== !!data.maintenance ||
          (data.user && !result.signedIn))) return await refresh();
        if (stopped) return;
        if (!data.user) {
          setGuestVersion(result.catalogueVersion);
          return;
        }
        const publicChange = data.catalogueVersion !== result.catalogueVersion;
        const requestChange = data.requestVersion !== result.requestVersion;
        if (publicChange || (requestChange && ["Requests","Modules","History","Library"].includes(page))) {
          const updated = await api("state");
          if (!stopped && data.user.id === updated.user?.id && data.user.role === updated.user.role)
            load(current => current === data ? updated : current);
        }
      } catch { /* Retry on the next check. */ }
    }
    const timer = setInterval(checkMode, 5000);
    window.addEventListener("focus", checkMode);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("focus", checkMode);
    };
  }, [data, page]);
  useEffect(() => {
    if (!["request","listing","recheck"].includes(source) || !isSuccess) return;
    const timer = window.setTimeout(
      () => setNotice({ message: "", isSuccess: false }),
      4000,
    );
    return () => window.clearTimeout(timer);
  }, [source, isSuccess]);
  useEffect(() => {
    if (page === "Requests" && draft && requestForm.current)
      requestForm.current.open = true;
  }, [page, draft]);
  const requestedMode =
    resume?.intent === "upload"
      ? "Seller"
      : ["request", "buy"].includes(resume?.intent)
        ? "Buyer"
        : null;
  const needsMode =
    requestedMode &&
    data?.user &&
    data.user.role !== "Admin" &&
    requestedMode !== data.user.role;
  // Login can include the one-time account mode choice. Resume only after it is complete.
  useEffect(() => {
    const user = data?.user;
    if (!resume || !user || user.access === "Choose" || needsMode) return;
    setResume(null);
    if (user.role === "Admin") return;
    const { intent, resource, filters, requestKind, requestSearch } = resume;
    setFilters(filters);
    setLimit(resume.limit || 12);
    const historyEntry = { tab: "Explore", choice: null, kind: "Notes", y: 0 };
    const item = data.listings.find(
      (x) => x.id === resource && x.status === "Published",
    );
    const trail =
      intent && (filters.search || resource || intent === "request")
        ? [historyEntry]
        : [];
    if (intent === "upload" && user.role === "Seller") {
      setPage(user.verification === "Verified" ? "Upload" : "Dashboard");
      if (user.verification !== "Verified")
        notify("Complete seller verification to upload notes.");
    } else if (intent === "request" && user.role === "Buyer") {
      if (item)
        trail.push({ ...historyEntry, tab: "Resource", choice: item.id });
      setDraft(requestDefaults(requestSearch, data.modules));
      select(kinds.includes(requestKind) ? requestKind : "Notes");
      setTrail(trail);
      setPage("Requests");
    } else if (item) {
      pick(item.id);
      const checkout =
        intent === "buy" &&
        user.role === "Buyer" &&
        !item.purchased &&
        item.price > 0 &&
        item.owner !== user.id;
      if (checkout)
        trail.push({ ...historyEntry, tab: "Resource", choice: item.id });
      setTrail(trail);
      setPage(checkout ? "Checkout" : "Resource");
    } else if (
      intent === "browse" ||
      resource ||
      filters.search ||
      filters.faculty
    ) {
      setPage("Explore");
      if (resource) notify("This resource is no longer available.");
    }
  }, [data, resume, needsMode]);
  function notify(message, isSuccess = false, source = "") {
    setNotice({ message, isSuccess, source });
  }
  function filter(values) {
    setFilters(values);
    setLimit(12);
  }
  async function refresh() {
    try {
      const updated = await api("state");
      if (
        data?.user?.id !== updated.user?.id ||
        data?.user?.role !== updated.user?.role
      ) {
        setTrail([]);
        setPage("");
        setUserQuery("");
        setModuleQuery("");
        setRequestFilter({});
        restoreRequest(null);
        select("Notes");
        pick(null);
      }
      load(updated);
      return true;
    } catch (e) {
      notify(e.message);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  async function send(action, body, next, success = "", onProgress) {
    try {
      notify("");
      const out = await api(action, body, onProgress);
      if (out.url) {
        if (action === "file" && !body.proof)
          trackDownload({ id: body.id, time: Date.now() });
        location.assign(out.url);
        return;
      }
      if (!(await refresh())) return false;
      if (action === "checkout" && body.price > 0 && out.transactionId) {
        pick(out.transactionId);
        setPage("Receipt");
        window.scrollTo(0, 0);
        return true;
      }
      if (next !== undefined) {
        if (!next) {
          setTrail([]);
          setPage("");
        } else {
          go(next);
          pick(null);
        }
      }
      notify(out.message || success, true, action);
      if (action === "verify") window.scrollTo(0, 0);
      if (action === "logout") {
        setDraft(null);
        setResume(null);
        setLibraryTab("All");
        filter({});
        pick(null);
      }
      if (action === "auth" || action === "logout") {
        history.replaceState(null, "", location.pathname + location.search);
        window.scrollTo(0, 0);
      }
      return true;
    } catch (e) {
      if (
        [
          "review",
          "declineMatch",
          "suggest",
          "close",
          "verifyDecision",
          "approve",
          "checkout",
          "addFunds",
        ].includes(action)
      )
        await refresh();
      notify(e.message);
      return false;
    }
  }
  if (!data) return <p>{message || "Loading…"}</p>;
  const {
    user: u,
    listings,
    requests,
    modules,
    orders,
    users,
    reports,
    alerts,
    saved,
  } = data;
  const toast = message &&
    (source !== "verify" || u?.verification === "Pending") && (
      <div
        className={isSuccess ? "notice success" : "notice"}
        role={isSuccess ? "status" : "alert"}
      >
        {message}
        <button
          type="button"
          aria-label="Dismiss message"
          onClick={() => notify("")}
        >
          ×
        </button>
      </div>
    );
  if (data.maintenance && !u)
    return (
      <main className="maintenancePage">
        <section>
          <strong>NoteNest</strong>
          <StudyClip />
          <h1>Website is in maintenance mode</h1>
          <p>We’re updating NoteNest. This page will reopen automatically when we’re back.</p>
          <button className="primary" onClick={refresh}>Check again</button>
          <details>
            <summary>Admin login</summary>
            <Auth inline admin recoveryOptions={data.recovery} error={message} clear={() => notify("")}
              send={send} onLogin={body => send("auth",body,"")} />
          </details>
        </section>
      </main>
    );
  if (!u)
    return (
      <PublicSite
        catalogueVersion={guestVersion}
        recovery={data.recovery}
        send={send}
        error={message}
        clear={() => notify("")}
        onLogin={async (body, context) => {
          const ok = await send("auth", body, "");
          if (ok === true) setResume(context);
          return ok;
        }}
      />
    );
  if (u.access === "Choose")
    return <ChooseAccess user={u} send={send} toast={toast} />;
  if (needsMode)
    return (
      <ContinueWithRole
        user={u}
        mode={requestedMode}
        send={send}
        toast={toast}
        code={requestDefaults(resume.requestSearch, modules).code}
        cancel={() => {
          notify("");
          setResume(null);
        }}
      />
    );
  const unread = alerts.filter((a) => !a.readAt).length;
  const unreadLabel = unread
    ? unread + (unread === 1 ? " unread notification" : " unread notifications")
    : "";
  const dual = u.access === "Both";
  const seller = u.role === "Seller",
    admin = u.role === "Admin",
    buyer = u.role === "Buyer";
  const pendingSellers = admin ? users.filter(a => a.verification === "Pending") : [];
  const nav = admin
    ? ["Dashboard", "Users", "Approvals", "Reports", "Modules", "Transactions", "Notifications"]
    : seller
      ? [
          "Dashboard",
          "Upload",
          "Listings",
          "Explore",
          "Requests",
          "Sales",
          "Notifications",
        ]
      : [
          "Explore",
          "Requests",
          "Saved",
          "Library",
          "Transactions",
          "Notifications",
        ];
  const tab = page || nav[0],
    activeNav =
      tab === "User details"
        ? "Users"
        : tab === "Receipt"
          ? seller
            ? "Sales"
            : "Transactions"
          : tab,
    mod = (id) => modules.find((m) => m.id === id) || {},
    mine = listings.filter((x) => x.owner === u.id),
    current = listings.find((x) => x.id === choice),
    published = listings.filter((x) => x.status === "Published");
  const canRespond = (r, user) => r && r.status === "Open" && r.moduleId &&
    !r.responded && !r.mine && user.role === "Seller" && user.verification === "Verified";
  async function changeMode(role, alert) {
    if (switching || admin || role === u.role) return;
    setSwitching(true);
    try {
      notify("");
      await api("mode", { role });
      const nextData = await api("state");
      if (alert && nextData.user?.id === u.id && role === "Seller") {
        const r = nextData.requests.find(r => r.noticeId === alert.id);
        const upload = canRespond(r,nextData.user);
        load(nextData);
        setTrail([]);
        setDraft(null);
        setRequestFilter(r ? {id:r.id} : {scope:"all"});
        pick(upload ? r.id : null);
        select(upload ? r.kind : "Notes");
        setPage(upload ? "Upload" : "Requests");
        window.scrollTo(0,0);
        return;
      }
      const keepResource =
        tab === "Resource" &&
        current &&
        nextData.user?.id === u.id &&
        nextData.listings.some(
          (x) => x.id === choice && x.status === "Published",
        );
      load(nextData);
      filter({});
      setDraft(null);
      setRequestFilter({});
      setTrail([]);
      setPage(keepResource ? "Resource" : "");
      pick(keepResource ? choice : null);
      select("Notes");
      window.scrollTo(0, 0);
    } catch (e) {
      notify(e.message);
    } finally {
      setSwitching(false);
    }
  }
  function go(next, requestId = null) {
    restoreRequest(null);
    if (!next || next === nav[0]) setTrail([]);
    else if (next !== tab || next === "Resource")
      setTrail((prev) => [
        ...prev.slice(-29),
        { tab, choice, kind, y: window.scrollY, requestId },
      ]);
    setPage(next);
    window.scrollTo(0, 0);
  }
  function back() {
    const last = trail.at(-1);
    setTrail((t) => t.slice(0, -1));
    setPage(last?.tab || nav[0]);
    restoreRequest(last?.requestId || null);
    pick(last?.choice || null);
    select(last?.kind || "Notes");
    notify("");
    requestAnimationFrame(() => window.scrollTo(0, last?.y || 0));
  }
  const goto = (t) => {
    if (t === "Requests") {
      setDraft(null);
      setRequestFilter({});
    }
    if (t === "Library") setLibraryTab("All");
    go(t);
    notify("");
    pick(null);
    select("Notes");
    window.scrollTo(0, 0);
  };
  const open = (id, p, requestId) => {
    pick(id);
    go(p, requestId);
    notify("");
    window.scrollTo(0, 0);
  };
  function requestResource(search = filters.search, type = filters.type) {
    goto("Requests");
    setDraft(requestDefaults(search, modules));
    select(kinds.includes(type) ? type : "Notes");
  }
  const inspectMember = (id) => open(id, "User details");
  const decision = (action, id, reviewed, subject) => (
    <>
      <span className={reviewed ? "reviewDone" : "reviewNeeded"}>
        {reviewed ? "Review confirmed" : "Review required"}
      </span>
      <button
        className="approveReview"
        disabled={!reviewed}
        onClick={() =>
          send(
            action,
            { id, ok: true },
            undefined,
            action === "verifyDecision"
              ? "Seller account approved. Notification sent."
              : "",
          )
        }
      >
        Approve
      </button>
      <ReasonButton action={action} id={id} subject={subject} send={send} />
    </>
  );
  async function download(id, proof = false) {
    const item = listings.find((row) => row.id === id);
    if (
      buyer &&
      !proof &&
      item?.price === 0 &&
      !item.purchased &&
      item.owner !== u.id
    ) {
      if (
        !(await send(
          "checkout",
          { id, price: 0, confirmed: true },
          undefined,
          "Free PDF added to My Library.",
        ))
      )
        return;
    }
    return send("file", { id, proof });
  }
  const file = (id, label = "Download PDF", proof = false) => (
    <button onClick={() => download(id, proof)}>{label}</button>
  );
  const requestTarget = requests.find((r) => r.id === choice);
  const selectModule = (
    <ModulePicker
      askAdmin={code => send("requestModule",{code})}
      modules={modules}
      current={
        current?.moduleId ||
        modules.find((m) => m.id === choice)?.id ||
        modules.find((m) => m.code === filters.search)?.id
      }
    />
  );
  const selectKind = (
    <label>
      Resource type
      <select name="kind" value={kind} onChange={(e) => select(e.target.value)}>
        {kinds.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </label>
  );
  const addFunds = async (amount, reference) =>
    send(
      "addFunds",
      { amount, confirmed: true, reference },
      undefined,
      "Added LKR " +
        amount.toLocaleString("en-US") +
        " in demo funds. No real payment was made.",
    );
  const ordered = new Set(listings.filter((x) => x.purchased).map((x) => x.id));
  const bookmarked = new Set(saved.map((s) => s.listing));
  const cards = (list) =>
    list.map((x) => (
      <ResourceCard
        key={x.id}
        item={x}
        module={mod(x.moduleId)}
        open={() => open(x.id, "Resource")}
        seller={
          admin && x.owner !== "notenest-samples" ? (
            <MemberName
              user={{ name: x.name, id: x.owner }}
              inspect={inspectMember}
            />
          ) : (
            x.name
          )
        }
        state={
          buyer &&
          (ordered.has(x.id)
            ? "In library"
            : bookmarked.has(x.id)
              ? "Saved"
              : "")
        }
      />
    ));
  // Show different faculties at the top rather than the last batch imported.
  const subjects = [...published].sort((x, y) => {
    const a = mod(x.moduleId),
      b = mod(y.moduleId);
    return (
      Number(x.owner === "notenest-samples") -
        Number(y.owner === "notenest-samples") ||
      a.year - b.year ||
      a.semester - b.semester ||
      Number(!!x.price) - Number(!!y.price) ||
      faculties.indexOf(a.faculty) - faculties.indexOf(b.faculty) ||
      a.code.localeCompare(b.code)
    );
  });
  const exploreNotes = () => {
    filter({ type: "Notes" });
    goto("Explore");
  };
  const browseButton = (
    <button onClick={exploreNotes}>Browse all notes →</button>
  );
  function recommendations() {
    const available = subjects.filter(
      (x) =>
        x.kind === "Notes" &&
        x.owner !== u.id &&
        !ordered.has(x.id) &&
        !bookmarked.has(x.id),
    );
    const picks = faculties
      .map((f) => available.find((x) => mod(x.moduleId).faculty === f))
      .filter(Boolean);
    if (!picks.length) return browseButton;
    return (
      <div className="suggestions">
        <div className="resultsHeading">
          <h2>Notes to explore</h2>
          {browseButton}
        </div>
        {cards(picks)}
      </div>
    );
  }
  const uploadButton = (
    <button
      onClick={() =>
        goto(u.verification === "Verified" ? "Upload" : "Dashboard")
      }
    >
      {u.verification === "Verified" ? "＋ Add notes" : "Verify to add notes"}
    </button>
  );
  let view;
  if (tab === "Explore") {
    view = (
      <Browse
        modules={modules}
        listings={published}
        filters={filters}
        filter={filter}
        cards={cards}
        limit={limit}
        more={() => setLimit((n) => n + 12)}
        request={buyer ? () => requestResource() : null}
        upload={seller ? uploadButton : null}
      />
    );
  }
  if (tab === "Saved") {
    const mySaved = published.filter((x) => bookmarked.has(x.id));
    view = (
      <>
        {mySaved.length ? (
          cards(mySaved)
        ) : (
          <p>Save a resource from its preview to find it here.</p>
        )}
        {recommendations()}
      </>
    );
  }
  if (tab === "Checkout" && buyer) {
    view =
      current &&
      current.status === "Published" &&
      current.price > 0 &&
      !current.purchased &&
      current.owner !== u.id ? (
        <CheckoutPage
          key={current.id + ":" + current.price}
          listing={current}
          wallet={u.wallet}
          addFunds={addFunds}
          subject={mod(current.moduleId)}
          onCancel={back}
          onConfirm={(method) =>
            send("checkout", {
              id: current.id,
              price: current.price,
              confirmed: true,
              method,
            })
          }
        />
      ) : (
        <p>
          This order has changed or is unavailable.{" "}
          <button onClick={back}>Return to resource</button>
        </p>
      );
  }
  if (tab === "Receipt") {
    const order = orders.find((o) => o.id === choice);
    view = order ? (
      <Receipt
        order={order}
        listing={listings.find((x) => x.id === order.listing)}
        role={u.role}
        open={open}
        goto={goto}
        download={(id) => send("file", { id })}
      />
    ) : (
      <p>This receipt is unavailable.</p>
    );
  }
  if (tab === "Resource" && !current)
    view = <p>This resource is no longer available.</p>;
  if (tab === "Permission" && admin && current)
    view = (
      <PermissionReview
        key={current.id}
        listing={current}
        send={send}
        back={back}
      />
    );
  if (tab === "Resource" && current) {
    const x = current,
      remove = bookmarked.has(x.id);
    const own = x.owner === u.id;
    const sample = !admin && !own && !x.purchased && x.price > 0;
    const related = published.filter(
      (y) => y.moduleId === x.moduleId && y.id !== x.id && y.kind === "Notes",
    );
    view = (
      <>
        <section className="resourceIntro">
          <small>
            {mod(x.moduleId).code} · {mod(x.moduleId).faculty} · {x.kind} ·{" "}
            {pageLabel(x)}
          </small>
          <h1>{x.title}</h1>
          <p>
            <b>{mod(x.moduleId).subject}</b> · Year {mod(x.moduleId).year} ·
            Semester {mod(x.moduleId).semester}
          </p>
          <p>{x.description}</p>
          <p>
            {admin && x.owner !== "notenest-samples" ? (
              <MemberName
                user={{ name: x.name, id: x.owner }}
                inspect={inspectMember}
              />
            ) : (
              x.name
            )}
            {!!x.sellerVerified && <VerifiedSeller />} · {money(x.price)}
          </p>
          {x.pickup && <p>Campus pickup · {x.pickup}</p>}
          {sample && !x.pickup && (
            <PreviewHint count={x.pageCount} />
          )}
          {!!x.purchased && buyer && !own && (
            <p className="unlocked">
              {x.price ? "Simulated purchase complete · " : "Free · "}
              {x.pickup ? "Pickup saved in Library" : "Full PDF unlocked"}
            </p>
          )}
          {x.status !== "Published" && <p>Listing status · {x.status}</p>}
          <div className="resourceActions">
            {own && !x.pickup && file(x.id)}
            {dual && buyer && x.owner === u.id && (
              <button onClick={() => changeMode("Seller")}>
                Manage as Seller
              </button>
            )}
            {seller &&
              !own &&
              !x.pickup &&
              (x.price === 0 || !!x.purchased) &&
              file(x.id)}
            {seller && !own && !dual && !!x.price && !x.purchased && (
              <button onClick={() => goto("Profile")}>
                Add Buyer in Profile to purchase
              </button>
            )}
            {seller && !own && dual && (
              <button disabled={switching} onClick={() => changeMode("Buyer")}>
                {x.price && !x.purchased
                  ? "Switch to Buyer to save or purchase"
                  : "Switch to Buyer to save"}
              </button>
            )}
            {buyer && x.owner !== u.id && (
              <>
                {x.status === "Published" && (
                  <button
                    onClick={() =>
                      send(
                        "save",
                        { id: x.id, remove },
                        undefined,
                        remove ? "Bookmark removed" : "Saved",
                      )
                    }
                  >
                    {remove ? "Unsave" : "Save"}
                  </button>
                )}
                {x.purchased ? (
                  <>
                    {!x.pickup && file(x.id)}
                    <button onClick={() => goto("Library")}>
                      Open library
                    </button>
                  </>
                ) : x.price > 0 ? (
                  <button
                    className="primary"
                    onClick={() => open(x.id, "Checkout")}
                  >
                    Buy for LKR {x.price}
                  </button>
                ) : (
                  <>
                    {!x.pickup && file(x.id)}
                    <Form
                      submit="Add to library"
                      onSend={() =>
                        send(
                          "checkout",
                          { id: x.id, price: 0, confirmed: true },
                          undefined,
                          "Added to your library.",
                        )
                      }
                    />
                  </>
                )}
              </>
            )}
            {seller && own && (
              <button onClick={() => goto("Listings")}>My listings</button>
            )}
            {seller && u.verification === "Verified" && (
              <button
                onClick={() => {
                  select("Notes");
                  open(x.moduleId, "Upload");
                }}
              >
                ＋ Add notes for {mod(x.moduleId).code}
              </button>
            )}
            {buyer && (
              <button
                onClick={() => requestResource(mod(x.moduleId).code, x.kind)}
              >
                Request this resource
              </button>
            )}
            {!own && !admin && x.status === "Published" && (
              <ReasonButton
                action="report"
                id={x.id}
                subject={x.title}
                send={send}
                next={nav[0]}
              />
            )}
          </div>
          <TrustGuide />
        </section>
        {!x.pickup && (
          <NoteReader key={x.id + ":" + sample} id={x.id} sample={sample} />
        )}
        {x.status === "Published" && (
          <ResourceReviews
            key={x.id}
            item={x}
            send={send}
            buyer={buyer && !own}
            downloadStarted={downloadStarted}
          />
        )}
        {related.length > 0 && (
          <>
            <h2>More notes for {mod(x.moduleId).code}</h2>
            {cards(related)}
          </>
        )}
      </>
    );
  }
  const myRequests = requests.filter((r) => r.mine);
  const libraryRequests = tab === "Library" && libraryTab === "My requests";
  const scope = requestFilter.scope || (buyer ? "mine" : "pending");
  const query = requestFilter.query || "";
  const visibleRequests = libraryRequests ? myRequests : requests.filter(r => {
    if (requestFilter.id) return requestFilter.id === r.id;
    if (scope === "mine" && !r.mine) return false;
    if (scope === "pending" && (r.status !== "Open" || r.responded || r.mine)) return false;
    if (scope === "responses" && (!r.responded || (buyer && !r.mine))) return false;
    const m = mod(r.moduleId);
    if (!inTerm(m, requestFilter)) return false;
    if (requestFilter.moduleId && r.moduleId !== requestFilter.moduleId) return false;
    const code = r.requestedCode || m.code;
    return cleanCode(code).includes(cleanCode(query)) ||
      [code,m.subject,r.title,r.kind].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });
  if (tab === "Requests" || libraryRequests)
    view = (
      <>
        {buyer && (
          <details ref={requestForm} className="requestComposer">
            <summary>＋ Request missing material</summary>
            <Form
              key={composerKey}
              submit="Post request"
              onSend={async (f) => {
                const posted = await send(
                  "request",
                  Object.fromEntries(f),
                );
                if (posted && requestForm.current) {
                  setRequestFilter({});
                  resetComposer(key => key + 1);
                  setDraft(null);
                  select("Notes");
                  requestForm.current.open = false;
                  requestForm.current
                    .querySelector("summary")
                    ?.focus({ preventScroll: true });
                  window.scrollTo(0, 0);
                }
                return posted;
              }}
            >
              <ModulePicker
                key={draft?.moduleId || draft?.code || "pick"}
                modules={modules}
                current={draft?.moduleId}
                missingCode={draft?.moduleId ? "" : draft?.code}
                allowMissing
              />
              {selectKind}
              <Field name="title" label="Topic and year" value={draft?.topic} />
              <small>Use the topic and include the year or week if it matters. We’ll check existing listings before asking sellers.</small>
              {rules}
            </Form>
          </details>
        )}
        {seller && uploadButton}
        {!libraryRequests && (requestFilter.id ?
          <button onClick={() => setRequestFilter({scope:"all"})}>Show all requests</button> :
          <div className="requestFilters">
            <label>Search requests
              <input type="search" placeholder="Module, topic or year" value={query}
                onChange={e => setRequestFilter({...requestFilter,scope,query:e.target.value})} />
            </label>
            <TermFilters value={requestFilter} onChange={v => setRequestFilter({...v, moduleId:""})} />
            <label>Filter by module
              <select value={requestFilter.moduleId || ""} onChange={e => setRequestFilter({...requestFilter,scope,query,moduleId:e.target.value})}>
                <option value="">All modules</option>
                <ModuleOptions modules={modules.filter(m => inTerm(m,requestFilter))} />
              </select>
            </label>
            <label>Show
              <select value={scope} onChange={e => setRequestFilter({...requestFilter,query,scope:e.target.value})}>
                {buyer ? <option value="mine">My requests</option> :
                  <option value="pending">Awaiting a response</option>}
                <option value="responses">{buyer ? "My matches" : "With responses"}</option>
                <option value="all">All requests</option>
              </select>
            </label>
          </div>)}
        {!visibleRequests.length && <p role="status">{query || requestFilter.id || requestFilter.moduleId || requestFilter.year || requestFilter.semester ? "No matching requests." :
          seller && scope === "pending" ? "No requests need a response right now." :
          scope === "responses" ? "No matches yet." : "No requests yet."}</p>}
        {visibleRequests.map((r) => {
          const x = published.find(
            (x) =>
              x.id === r.matchId &&
              x.kind === r.kind &&
              x.moduleId === r.moduleId,
          );
          const alternatives = published.filter(
            (y) =>
              y.moduleId === r.moduleId &&
              y.kind === r.kind &&
              y.id !== x?.id &&
              !r.declined?.includes(y.id),
          );
          const status =
            r.status === "Open" ? (r.responded ? "Responded" : "Pending") : r.status;
          return (
            <section className="requestEntry" key={r.id}>
              <div className="requestTop">
                <small>
                  {r.requestedCode || mod(r.moduleId).code} · {r.kind}
                  {r.mine && " · My request"}
                </small>
                <span className={"requestState state" + status}>{status}</span>
              </div>
              {r.requestedCode && <p>Awaiting a module directory entry.</p>}
              <h3>{r.title}</h3>
              {seller && r.status === "Open" && !r.responded && !r.mine && r.moduleId &&
                u.verification !== "Verified" && <p>Complete student ID verification on your dashboard to upload a response.</p>}
              {buyer && r.mine && r.moduleId && !r.responded && r.status === "Open" && (
                <button onClick={() => send("recheck", {id:r.id})}>Check again</button>
              )}
              {r.status === "Open" &&
                r.moduleId &&
                !r.responded && !r.mine &&
                seller &&
                u.verification === "Verified" && (
                  <button
                    onClick={() => {
                      select(r.kind);
                      open(r.id, "Upload");
                    }}
                  >
                    Upload for this request
                  </button>
                )}
              {r.status === "Open" && !r.responded && alternatives.length > 0 && (
                <details>
                  <summary>
                    Other resources for {mod(r.moduleId).code}
                  </summary>
                  {cards(alternatives)}
                </details>
              )}
              {r.responded && (x && buyer && r.mine ? (
                <button className="matchedResource" onClick={() => open(x.id, "Resource")}>
                  View {x.kind === "Notes" ? "notes" : "material"} · {x.title} →
                </button>
              ) : <p className="matchHint">A seller has responded to this request.</p>)}
              {r.status === "Open" && (
                <>
                  {x && buyer && r.mine && (
                    <>
                      <button
                        onClick={() =>
                          send(
                            "close",
                            { id: r.id, listing: x.id },
                            undefined,
                            "Request fulfilled.",
                          )
                        }
                      >
                        Mark fulfilled
                      </button>
                      <button
                        className="declineMatch"
                        onClick={() =>
                          send(
                            "declineMatch",
                            { id: r.id, listing: x.id },
                            undefined,
                            "Match declined. Your request is pending again.",
                          )
                        }
                      >
                        Decline match
                      </button>
                      <p className="matchHint">
                        Declining keeps your request open for a different
                        resource.
                      </p>
                    </>
                  )}
                  {!r.responded && alternatives.length > 0 && (
                    <select
                      aria-label="Suggest a listing"
                      value=""
                      onChange={(e) =>
                        send("suggest", { id: r.id, listing: e.target.value })
                      }
                    >
                      <option value="" disabled>
                        Suggest matching listing
                      </option>
                      {alternatives.map((y) => (
                        <option key={y.id} value={y.id}>
                          {y.title}
                        </option>
                      ))}
                    </select>
                  )}
                  {!r.mine && (
                    <ReasonButton
                      action="report"
                      id={r.id}
                      subject={r.title}
                      send={send}
                      next={nav[0]}
                    />
                  )}
                </>
              )}
            </section>
          );
        })}
      </>
    );
  if (tab === "Dashboard" && seller)
    view = (
      <>
        <div className="metrics">
          {[
            ["Published", mine.filter((x) => x.status === "Published").length],
            ["Downloads", mine.reduce((a, x) => a + x.downloads, 0)],
            ["Orders", orders.length],
            [
              "Seller demo balance",
              "LKR " + u.wallet.available.toLocaleString("en-US"),
            ],
          ].map(([k, v]) => (
            <section key={k}>
              {k}
              <h2>{v}</h2>
            </section>
          ))}
        </div>
        <section>
          <h2>
            Seller verification{" "}
            {u.verification === "Verified" ? (
              <VerifiedSeller />
            ) : (
              "· " + u.verification
            )}
          </h2>
          <VerificationForm user={u} send={send} />
          {u.verification === "Verified" && (
            <button onClick={() => goto("Upload")}>Upload resource</button>
          )}
        </section>
        {browseButton}
      </>
    );
  if (tab === "Upload")
    view =
      u.verification !== "Verified" ? (
        <>
          <p>Complete verification on your dashboard first.</p>
          {policyLink}
        </>
      ) : (
        <Form
          key={choice || "new"}
          submit={current ? "Save changes" : "Publish or submit for review"}
          onSend={(f, progress) => send("listing", f, "Listings", "", progress)}
        >
          {current && <input type="hidden" name="id" value={current.id} />}
          {requestTarget ? (
            <div className="respondingTo">
              <strong>Responding to “{requestTarget.title}”</strong>
              <p>{mod(requestTarget.moduleId).code} · {mod(requestTarget.moduleId).subject} · {requestTarget.kind}</p>
              The buyer gets a link when this material goes live. Sellers get a short update.
              <input type="hidden" name="requestId" value={requestTarget.id} />
              <input type="hidden" name="kind" value={requestTarget.kind} />
              <input type="hidden" name="moduleId" value={requestTarget.moduleId} />
            </div>
          ) : <>
            {selectModule}
            {current ? <input type="hidden" name="kind" value={kind} /> : selectKind}
          </>}
          <Field label="Title" name="title" value={current?.title || requestTarget?.title} />
          <Field
            label="Description"
            name="description"
            value={current?.description || (requestTarget ? `Resource for ${requestTarget.title} (${mod(requestTarget.moduleId).code})` : undefined)}
          />
          {!current && kind !== "Book" && (
            <small>{process.env.NOTENEST_HOSTED === "1" ? "For safety, uploaded PDFs are rebuilt as page images. Selectable text and links are removed." : "Antivirus checks each uploaded file before storage."} We check every PDF for duplicates. Buying a PDF does not grant resale rights. Duplicate uploads are blocked and reported to admins.</small>
          )}
          <PricingAndPermission
            initial={current?.price || 0}
            kind={kind}
            proofLimit={pdfLimits.proof}
          >
            {kind === "Book" ? (
              <Field
                name="pickup"
                label="Campus pickup location"
                value={current?.pickup}
              />
            ) : (
              !current && (
                <Field
                  name="pdf"
                  label="Resource PDF"
                  maxMB={pdfLimits.pdf}
                  type="file"
                />
              )
            )}
          </PricingAndPermission>
          {rules}
        </Form>
      );
  if (tab === "Listings")
    view = (
      <>
        {uploadButton}
        {browseButton}
        {!mine.length && <p>Your own uploads will appear here.</p>}
        {mine.map((x) => (
          <article className="resourceCard" key={x.id}>
            <div>
              <h3>{x.title}</h3>
              {mod(x.moduleId).code} · {x.status} · {money(x.price)}
              {x.status === "Pending" && <p>Waiting for admin approval before appearing in Explore.</p>}
            </div>
            {x.status === "Published" && (
              <button onClick={() => {
                filter({search:mod(x.moduleId).code,type:x.kind,listingId:x.id});
                goto("Explore");
              }}>View in Explore</button>
            )}
            {!x.pickup && (
              <button onClick={() => open(x.id, "Resource")}>Read PDF</button>
            )}
            <button
              disabled={["Removed", "Hidden"].includes(x.status)}
              onClick={() => {
                select(x.kind);
                open(x.id, "Upload");
              }}
            >
              Edit
            </button>
            <button
              onClick={() =>
                confirm("Delete listing?") && send("delete", { id: x.id })
              }
            >
              Delete
            </button>
          </article>
        ))}
      </>
    );
  if (tab === "Sales" || tab === "Transactions")
    view = (
      <Transactions
        role={u.role}
        wallet={u.wallet}
        addFunds={addFunds}
        reload={refresh}
        orders={orders}
        openReceipt={(id) => open(id, "Receipt")}
        explore={() => goto("Explore")}
      />
    );
  if (tab === "Library" && buyer) {
    const paid = orders.filter((o) => o.amount > 0);
    const free = orders.filter((o) => !o.amount);
    const sections = {
      All: orders,
      Purchased: paid,
      Free: free,
      "My requests": myRequests,
    };
    const selected = sections[libraryTab];
    view = (
      <>
        <div className="libraryTabs" role="group" aria-label="My Library">
          {Object.entries(sections).map(([name, rows]) => (
            <button
              key={name}
              aria-pressed={libraryTab === name}
              onClick={() => setLibraryTab(name)}
            >
              {name === "All"
                ? "All resources"
                : name === "Free"
                  ? "Free downloads"
                  : name}{" "}
              ({rows.length})
            </button>
          ))}
        </div>
        {libraryRequests ? (
          view
        ) : (
          <>
            {!selected.length && (
              <p>
                {libraryTab === "Free"
                  ? "Free downloads and PDFs you add to your library appear here."
                  : libraryTab === "Purchased"
                    ? "Your simulated purchases will appear here."
                    : "Download a free PDF or complete a simulated purchase to build your library."}
              </p>
            )}
            {selected.map((o) => (
              <article className="resourceCard" key={o.id}>
                <div>
                  <small>
                    {o.amount ? "Simulated purchase" : "Free resource"} ·{" "}
                    {new Date(o.createdAt).toLocaleDateString()}
                  </small>
                  <h3>{o.title}</h3>
                  {money(o.amount)}
                </div>
                {o.amount > 0 && (
                  <button onClick={() => open(o.id, "Receipt")}>
                    View receipt
                  </button>
                )}
                {buyer &&
                  (() => {
                    const entry = listings.find((x) => x.id === o.listing);
                    if (!entry) return <p>Currently unavailable</p>;
                    if (!entry.purchased)
                      return (
                        <button onClick={() => open(o.listing, "Resource")}>
                          View current price
                        </button>
                      );
                    return entry.pickup ? (
                      <p>Campus pickup · {entry.pickup}</p>
                    ) : (
                      <>
                        <button onClick={() => open(o.listing, "Resource")}>
                          Read PDF
                        </button>
                        {file(o.listing)}
                      </>
                    );
                  })()}
              </article>
            ))}
            {recommendations()}
          </>
        )}
      </>
    );
  }
  if (tab === "Notifications")
    view = (
      <Notifications
        alerts={alerts}
        user={u}
        published={published}
        open={open}
        goto={goto}
        canUpload={alert => canRespond(requests.find(r => r.noticeId === alert.id),u)}
        viewRequest={alert => {
          const target = requests.find(r => r.noticeId === alert.id);
          if (canRespond(target,u)) {
            select(target.kind);
            open(target.id, "Upload");
          } else {
            goto("Requests");
            setRequestFilter(target ? {id:target.id} : {scope:"all"});
          }
        }}
        switchToSeller={alert => changeMode("Seller",alert)}
      />
    );
  if (tab === "Profile")
    view = (
      <ProfilePage
        user={u}
        send={send}
        notify={notify}
        message={message}
        switchToSeller={() => changeMode("Seller")}
      />
    );
  if (admin) {
    const ids = pendingSellers,
      papers = listings.filter((x) => x.status === "Pending");
    if (tab === "Dashboard")
      view = (
        <>
          <section className="maintenancePanel">
            <h2>Maintenance mode · {data.maintenance ? "On" : "Off"}</h2>
            <p>When on, only admins can use NoteNest. Student sessions pause until you reopen the site.</p>
            <button className="primary" onClick={() => {
              if (data.maintenance || window.confirm("Pause access for all students and visitors?"))
                send("maintenance", {enabled: !data.maintenance});
            }}>{data.maintenance ? "Turn off maintenance mode" : "Turn on maintenance mode"}</button>
          </section>
          <AdminAnalytics data={data.analytics} />
          {browseButton}
          <button onClick={() => goto("Approvals")}>
            {ids.length} ID checks · {papers.length} papers
          </button>
          <button onClick={() => goto("Reports")}>
            {reports.filter((r) => r.status === "Pending").length} reports
            pending
          </button>
        </>
      );
    if (tab === "Approvals")
      view = (
        <>
        {data.pendingIdDeletions>0 && <p className="sampleHint" role="status">
          Student ID files awaiting deletion · {data.pendingIdDeletions}. NoteNest retries automatically.
          Check private storage if this count stays above zero.
        </p>}
        <ApprovalHistory sellers={ids} papers={papers} history={data.approvalHistory}>
          {(ids,papers) => <>
          {ids.map((a) => (
            <article key={a.id} className="approvalRow">
              <div>
                <MemberName user={a} inspect={inspectMember} /> ·{" "}
                {a.registration}
                <small>Seller verification · Submitted {approvalDate(a.submittedAt)}</small>
              </div>
              <ReviewIdentity member={a} notify={notify} send={send} />
              {decision("verifyDecision", a.id, a.reviewed, a.name)}
            </article>
          ))}
          {papers.map((x) => (
            <article key={x.id} className="approvalRow">
              <div>
                {x.title} · {money(x.price)} ·{" "}
                <MemberName
                  user={{ name: x.name, id: x.owner }}
                  inspect={inspectMember}
                />
                <small>{x.kind} · Submitted {approvalDate(x.submittedAt)}</small>
              </div>
              <button onClick={() => open(x.id, "Resource")}>Paper</button>
              <button onClick={() => open(x.id, "Permission")}>
                Permission
              </button>
              {decision("approve", x.id, x.reviewed, x.title)}
            </article>
          ))}
          </>}
        </ApprovalHistory>
        </>
      );
    if (tab === "Users")
      view = (
        <UserDirectory
          resetRequests={data.resetRequests}
          refresh={refresh}
          users={users}
          adminId={u.id}
          query={userQuery}
          setQuery={setUserQuery}
          inspect={inspectMember}
          profile={() => goto("Profile")}
          send={send}
        />
      );
    if (tab === "User details")
      view = (
        <MemberDetails
          key={choice}
          id={choice}
          initialRequestId={restoredRequest}
          readResource={(id, requestId) => open(id, "Resource", requestId)}
        />
      );
    if (tab === "Reports")
      view = reports.map((r) => (
        <article key={r.id}>
          <div>
            {[...requests, ...listings].find((a) => a.id === r.target)?.title} ·{" "}
            {r.reason} · {r.status} {r.author === "guest" && " · Guest report"}
          </div>
          {r.status === "Pending" && (
            <>
              {listings.find((x) => x.id === r.target)?.kind !== "Book" &&
                r.category === "listings" && (
                  <button onClick={() => open(r.target, "Resource")}>
                    Inspect
                  </button>
                )}
              <button onClick={() => send("resolve", { id: r.id, ok: true })}>
                {r.author === "guest" ? "Dismiss report" : "Restore"}
              </button>
              <button onClick={() => send("resolve", { id: r.id })}>
                Remove
              </button>
            </>
          )}
        </article>
      ));
    if (tab === "Modules") {
      const newModules = alerts.filter(a=>a.kind==="module-suggestion").map(a=>a.message)
        .filter(code=>!modules.some(m=>m.code===code));
      const pendingCodes = [...new Set([
        ...requests.filter(r=>r.requestedCode && r.status==="Open").map(r=>r.requestedCode),
        ...newModules,
      ])];
      const directory = modules.filter(m => moduleMatches(m, moduleQuery));
      view = (
        <>
          {pendingCodes.length > 0 && <div className="respondingTo">
            <strong>Requested modules</strong>
            <p>Select a code to add its details. This will let sellers answer the request.</p>
            {pendingCodes.map(code => <button key={code} onClick={() => pick(code)}>{code}</button>)}
          </div>}
          <Form
            submit="Add module"
            onSend={async f => {
              const saved = await send("module", Object.fromEntries(f), undefined, "Module added to the directory.");
              if (saved) {pick(null); setModuleQuery("");}
              return saved;
            }}
          >
            <label>
              Faculty
              <select name="faculty" required>
                {faculties.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <Field key={choice || "new"} name="code" label="Module code" value={choice || ""} />
            {["subject", "year", "semester"].map((n) => (
              <Field
                key={n}
                name={n}
                label={n}
                type={["year", "semester"].includes(n) ? "number" : "text"}
              />
            ))}
          </Form>
          <h2>Module directory</h2>
          <label className="directoryFilter">Search modules
            <input type="search" value={moduleQuery} placeholder="Type a code or subject"
              list="module-suggestions" onChange={e => setModuleQuery(e.target.value)} />
          </label>
          <ModuleSuggestions modules={modules} />
          {!directory.length && <p>No matching modules.</p>}
          {directory.map((m) => (
            <details key={m.id}>
              <summary>
                {m.code} · {m.subject} · {m.faculty} ·{" "}
                {published.filter((x) => x.moduleId === m.id).length} resources
              </summary>
              {cards(published.filter((x) => x.moduleId === m.id))}
            </details>
          ))}
        </>
      );
    }
  }
  const historySection = historyCategory(u.role,tab);
  if (tab === "History")
    view = <ActivityHistory data={data} initial={choice} open={open} select={pick} published={published} />;
  return (
    <>
      {toast}
      <header>
        {logo}
        {!admin && !dual && <span className="activeMode">{u.role}</span>}
        {dual && (
          <ModeSwitcher mode={u.role} busy={switching} onSwitch={changeMode} />
        )}
        <nav id="navigation" aria-label="Main navigation">
          <div
            className={
              "primaryLinks " + (buyer ? "buyerLinks" : "workspaceLinks")
            }
          >
            {nav.map((t) => (
              <button
                key={t}
                aria-current={activeNav === t ? "page" : undefined}
                className={
                  (activeNav === t ? "active" : "") +
                  (t === "Notifications" && unread ? " hasUnread" : "")
                }
                aria-describedby={
                  t === "Notifications" && unread ? "unreadSummary" : undefined
                }
                onClick={() => {
                  if (t === "Explore") filter({});
                  goto(t);
                  refresh();
                }}
              >
                {t}
                {t === "Approvals" && pendingSellers.length > 0 && (
                  <span className="unreadCount" title="Pending seller approvals" aria-label={pendingSellers.length + " pending seller approvals"}>
                    {pendingSellers.length}
                  </span>
                )}
                {t === "Notifications" && unread > 0 && (
                  <span
                    className="unreadCount"
                    aria-hidden="true"
                    title={unreadLabel}
                  >
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="accountLinks">
            <button
              aria-current={tab === "Profile" ? "page" : undefined}
              className={tab === "Profile" ? "active" : ""}
              onClick={() => {
                goto("Profile");
                refresh();
              }}
            >
              <Avatar user={u} />
              Profile
            </button>
          </div>
        </nav>
        {!admin && (
          <span
            className="unreadSummary"
            id="unreadSummary"
            role="status"
            aria-atomic="true"
          >
            {unreadLabel}
          </span>
        )}
      </header>
      <main key={tab} className={tab === "Receipt" ? "receiptMain" : undefined}>
        {!admin && tab !== "Notifications" && (
          <DecisionBanner
            alerts={alerts}
            user={u}
            open={() => goto("Notifications")}
          />
        )}
        {tab !== nav[0] && (
          <button className="backLink" onClick={back}>
            <span aria-hidden="true">←</span> Back to{" "}
            {trail.at(-1)?.tab || nav[0]}
          </button>
        )}
        {!["Explore", "Resource"].includes(tab) && (
          historySection ?
            <div className="withHistory">
              <h1>{tab}</h1>
              <button onClick={() => {open(historySection,"History"); refresh();}}>
                View history <span aria-hidden="true">→</span>
              </button>
            </div> :
            <h1>{tab === "Library" ? "My Library" : tab}</h1>
        )}
        {Array.isArray(view) && !view.length ? <p>Nothing here yet.</p> : view}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <Site>
    <RecoveryRoute><App /></RecoveryRoute>
  </Site>,
);

function StudyClip() {
  const clip = React.useRef(null);
  const glasses = React.useRef(null);
  const gaze = React.useRef(null);
  useEffect(() => {
    const video = clip.current;
    let pointer, frame, dx = 0, dy = 0;
    const follow = e => { pointer = [e.clientX, e.clientY]; };
    const reset = () => { pointer = null; };
    function draw() {
      if (video.paused) return;
      // Match the 144-frame video’s head tilt and bob in its original coordinates.
      const i = Math.floor(video.currentTime * 24) % 144;
      const t = i * Math.PI / 72, s = Math.sin(t);
      const y = 106 + 3 * Math.sin(3*t) - 6 * Math.max(0,-s);
      glasses.current.setAttribute("transform", `translate(230 ${y}) rotate(${s * 2.865})`);
      glasses.current.style.visibility = [23,24,25,94,95,96].includes(i) ? "hidden" : "visible";
      const rect = video.getBoundingClientRect();
      const xDiff = pointer ? pointer[0] - rect.left - rect.width * 230/480 : 0;
      const yDiff = pointer ? pointer[1] - rect.top - rect.height * (y+3)/240 : 0;
      const distance = Math.max(1, rect.width * .22, Math.hypot(xDiff,yDiff));
      dx += (10*xDiff/distance - dx)*.2;
      dy += (8*yDiff/distance - dy)*.2;
      gaze.current.setAttribute("transform", `translate(${dx} ${dy})`);
      frame = requestAnimationFrame(draw);
    }
    function start() {
      cancelAnimationFrame(frame);
      draw();
    }
    window.addEventListener("pointermove", follow);
    document.documentElement.addEventListener("pointerleave", reset);
    window.addEventListener("blur", reset);
    video.addEventListener("play", start);
    if (!video.paused) start();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", follow);
      document.documentElement.removeEventListener("pointerleave", reset);
      window.removeEventListener("blur", reset);
      video.removeEventListener("play", start);
    };
  }, []);
  const [playing, setPlaying] = useState(false);
  return (
    <div className="studyClip">
      <video ref={clip} muted loop playsInline poster="/study.png"
        autoPlay={!window.matchMedia("(prefers-reduced-motion: reduce)").matches}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        aria-label="A chick in a graduation cap waves from behind a laptop">
        <source src="/study.mp4" type="video/mp4" />
      </video>
      <svg aria-hidden="true" viewBox="0 0 480 240"
        style={{position:"absolute", inset:0, width:"100%", height:"100%", pointerEvents:"none"}}>
        <g ref={glasses} style={{visibility:"hidden"}}>
          {[-29,29].map(x => <circle key={x} cx={x} cy="3" r="17" fill="#fff1aa" />)}
          <g ref={gaze}>
            {[-29,29].map(x => (
              <g key={x}>
                <ellipse cx={x} cy="3" rx="5.8" ry="8" fill="#422f3c" />
                <circle cx={x-2} cy="0" r="2" fill="white" />
              </g>
            ))}
          </g>
        </g>
      </svg>
      <button type="button" aria-label={playing ? "Pause animation" : "Play animation"}
        onClick={() => playing ? clip.current.pause() : clip.current.play().catch(() => {})}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d={playing ? "M3 2h4v12H3zM9 2h4v12H9z" : "M3 1l11 7-11 7z"} /></svg>
      </button>
    </div>
  );
}
