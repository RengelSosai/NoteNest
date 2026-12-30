import {ModuleSuggestions} from "./ModulePicker";
import { ResourceReviews } from "./Community";
import React, { useEffect, useState } from "react";
import faculties from "../../../database/faculties.json";
import api from "../api";
import { logo } from "./Common";
import Auth from "./Auth";
import {
  Browse,
  ResourceCard,
  guestRequestLabel,
  requestDefaults,
  TrustGuide,
  formatPrice,
  pageLabel,
} from "./Catalogue";
import { VerifiedSeller } from "./Verification";
import { ReasonButton } from "./Access";
import NoteReader, { PreviewHint } from "./NoteReader";

const icons = {
  arrow: "M4 12h16m-6-6 6 6-6 6",
  back: "M20 12H4m6-6-6 6 6 6",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15 15l6 6",
  campus: "m2 9 10-5 10 5-10 5L2 9Zm4 3v5q6 5 12 0v-5m4-3v7",
  chip: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  flask:
    "M9 3h6m-5 0v7L4 20q0 1 2 1h12q2 0 2-1l-6-10V3M8 14q2-1 4 0t4 0m-6 3h.1m4 1h.1",
  chart: "M4 21v-6h3v6M11 21V11h3v10m4 0V8h3v13M3 10l5-5 4 2 7-5m-4 0h4v4",
};
function Icon({ name, size = 20 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

function Search({ modules, term = "", faculty = "" }) {
  return (
    <form
      className="moduleSearch"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        const params = new URLSearchParams();
        const text = event.currentTarget.elements.q.value.trim();
        if (text) params.set("q", text);
        if (faculty) params.set("faculty", faculty);
        location.hash = "browse" + (params.size ? "?" + params : "");
      }}
    >
      <Icon name="search" size={23} />
      <input
        type="search"
        aria-label="Module code or subject"
        name="q"
        list="module-suggestions"
        maxLength={120}
        placeholder="e.g. TICT3153 or subject"
        defaultValue={term}
      />
      <ModuleSuggestions modules={modules} />
      <button type="submit">Search</button>
    </form>
  );
}

function Home({ modules }) {
  return (
    <main className="homePage">
      <div className="homeIntro">
        <div className="wrap introLayout">
          <div className="introCopy">
            <div className="campusLabel">
              <Icon name="campus" size={23} />
              University of Vavuniya
            </div>
            <h1>
              Find <br />
              <em>
                <span>
                  study notes
                  <svg viewBox="0 0 202 16" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M1 13Q73-8 198 8q7 3-2 5Q97 4 8 16Z"
                    />
                  </svg>
                </span>
              </em>
            </h1>
            <p>
              Find lecture notes, past papers and books shared by students
              across all three faculties.
            </p>
            <Search modules={modules} />
            <div className="quickPaths">
              Try <a href="#browse?q=TICT3153">TICT3153</a>
              <a href="#browse">
                Browse all resources <Icon name="arrow" size={16} />
              </a>
            </div>
          </div>
          <img
            className="campusArt"
            src="/campus.svg"
            width="640"
            height="480"
            alt=""
          />
        </div>
      </div>
      <div className="wrap facultyBlock" id="faculties">
        <div className="blockTitle">
          <h2>Browse by faculty</h2>
          <a href="#modules">
            All modules <Icon name="arrow" size={18} />
          </a>
        </div>
        <div className="facultyGrid">
          {faculties.map((name, index) => {
            const count = modules?.filter((m) => m.faculty === name).length;
            return (
              <a
                key={name}
                className="facultyCard"
                href={"#modules?faculty=" + encodeURIComponent(name)}
              >
                <span className="facultyIcon">
                  <Icon name={["chip", "flask", "chart"][index]} size={31} />
                </span>
                <span>
                  {name}
                  <small>
                    {count === undefined
                      ? "View modules"
                      : count + (count === 1 ? " module" : " modules")}
                  </small>
                </span>
                <Icon name="arrow" />
              </a>
            );
          })}
        </div>
      </div>
      <div className="wrap guideBlock" id="how-it-works">
        <h2>How it works</h2>
        {catalogueOnly ? <ol>
          <li><h3>Find your module</h3><p>Search by subject or module code across all three faculties.</p></li>
          <li><h3>Read a preview</h3><p>See the opening pages of each sample workbook in the PDF reader.</p></li>
          <li><h3>Keep a free copy</h3><p>Download a free study guide to revise offline.</p></li>
        </ol> : <ol>
          <li>
            <h3>Find your module</h3>
            <p>
              Search by code or subject, or choose a faculty to see the modules
              it offers.
            </p>
          </li>
          <li>
            <h3>Build your library</h3>
            <p>
              Preview notes and download free PDFs as a guest. Log in to keep a
              library or try simulated checkout for paid materials.
            </p>
          </li>
          <li>
            <h3>Share or request notes</h3>
            <p>
              Request missing materials, or verify your student ID to share your
              own work.
            </p>
          </li>
        </ol>}
      </div>
    </main>
  );
}

function Directory({ params, modules, failed, retry }) {
  const term = params.get("q")?.trim() || "";
  const faculty = faculties.includes(params.get("faculty"))
    ? params.get("faculty")
    : "";
  const results = modules?.filter(
    (m) =>
      (!faculty || m.faculty === faculty) &&
      (m.subject.toLowerCase().includes(term.toLowerCase()) ||
        m.code
          .toLowerCase()
          .replace(/[ -]/g, "")
          .includes(term.toLowerCase().replace(/[ -]/g, ""))),
  );
  return (
    <main className="wrap directory">
      <a href="#faculties">
        <Icon name="back" />
        Back to faculties
      </a>
      <h1>{faculty || "All modules"}</h1>
      <Search modules={modules} key={term} term={term} faculty={faculty} />
      {failed ? (
        <p role="alert">
          Modules could not be loaded.{" "}
          <button onClick={retry}>Try again</button>
        </p>
      ) : !results ? (
        <p role="status">Loading modules…</p>
      ) : (
        <>
          <div className="blockTitle">
            <h2 aria-live="polite">
              {results.length} {results.length === 1 ? "module" : "modules"}
            </h2>
            {(term || faculty) && <a href="#modules">Clear filters</a>}
          </div>
          {results.length === 0 && (
            <p>
              No matches. Try another module code or subject, or clear the
              filters to see all modules.
            </p>
          )}
          <ul>
            {results.map((m) => (
              <li key={m.code}>
                <div>
                  <small>
                    {m.code} · Year {m.year} · Semester {m.semester}
                  </small>
                  <h3>{m.subject}</h3>
                  <p>
                    {m.faculty} · {m.resources}{" "}
                    {m.resources === 1 ? "resource" : "resources"}
                  </p>
                </div>
                {catalogueOnly && !m.resources ? <span>No sample yet</span> : <a
                  href={
                    (m.resources ? "#browse?q=" : "#login?intent=request&q=") +
                    encodeURIComponent(m.code)
                  }
                >
                  {m.resources ? "Browse resources" : guestRequestLabel(m.code)}{" "}
                  <Icon name="arrow" size={17} />
                </a>}
              </li>
            ))}
          </ul>
          {!catalogueOnly && <p className="requestLink">
            Missing a resource?{" "}
            <a href={"#login?intent=request&q=" + encodeURIComponent(term)}>
              {guestRequestLabel(requestDefaults(term, modules).code)}{" "}
              <Icon name="arrow" size={16} />
            </a>
          </p>}
        </>
      )}
    </main>
  );
}

function GuestPreview({ item: x, module: m, back, login, request }) {
  const [report, setReport] = useState("");
  const url = "/api/catalogue/" + encodeURIComponent(x.id);
  const book = x.kind === "Book";
  return (
    <main className="wrap guestStudy">
      <a className="studyBack" href={back}>
        ← Back to results
      </a>
      <section className="resourceIntro guestIntro">
        <div className="studyMeta">
          <b>{m.code}</b>
          <span>{x.kind}</span>
          <span>{pageLabel(x)}</span>
        </div>
        <h1>{x.title}</h1>
        <p>
          <b>{m.subject}</b> · Year {m.year} · Semester {m.semester}
        </p>
        <p>{x.description}</p>
        <p>
          {x.example ? "NoteNest sample" : m.faculty}{" "}
          {!!x.sellerVerified && <VerifiedSeller />}
        </p>
        {catalogueOnly ? <p className={x.price ? "previewHint" : "unlocked"}>
          {x.price ? "Free preview · The first two pages of this sample workbook are available." : "Free · Read online or download the full PDF."}
        </p> : book ? (
          <p>
            Physical book for collection on campus. The pickup details appear in
            your Library.
          </p>
        ) : x.price > 0 ? (
          <PreviewHint count={x.pageCount} />
        ) : (
          <p className="unlocked">
            Free · Download as a guest or log in first to save a copy in My
            Library.
          </p>
        )}
        <div className="guestActions">
          {catalogueOnly && x.price > 0 ? null : x.price > 0 ? (
            <a className="studyPrimary" href={login("buy")}>
              Buy for {formatPrice(x.price)}
            </a>
          ) : book ? (
            <a className="studyPrimary" href={login("resource")}>
              View pickup details
            </a>
          ) : (
            <a
              className="studyPrimary"
              download="resource.pdf"
              href={catalogueOnly ? "/samples/" + x.id + ".pdf" : url + "/preview?download=1"}
            >
              Download PDF
            </a>
          )}
          {!catalogueOnly && <><button onClick={request}>{guestRequestLabel(m.code)}</button>
          <ReasonButton
            action="report"
            id={x.id}
            subject={x.title}
            send={async (_action, body) => {
              try {
                await api("catalogue/" + encodeURIComponent(x.id) + "/report", {
                  reason: body.reason,
                });
                setReport("Thank you. An admin will review this resource.");
                return true;
              } catch (err) {
                setReport(err.message);
                return false;
              }
            }}
          /></>}
        </div>
        {report && <p role="status">{report}</p>}
        {!catalogueOnly && <TrustGuide />}
      </section>
      {!book && <NoteReader key={x.id} guest id={x.id} sample={x.price > 0} />}
      {!catalogueOnly && <ResourceReviews key={x.id} item={x} />}
    </main>
  );
}

const catalogueOnly = process.env.NOTENEST_CATALOGUE === "1";
const choices = ["type", "price", "faculty", "year", "semester", "sort"];
function searchParams(filters) {
  const params = new URLSearchParams();
  if (filters.search) params.set("q", filters.search);
  for (const key of choices) if (filters[key]) params.set(key, filters[key]);
  return params;
}
function link(route, params) {
  return "#" + route + (params.size ? "?" + params.toString() : "");
}

export default function PublicSite({ catalogueVersion, hosted, send, error, clear, onLogin }) {
  const [hash, setHash] = useState(
    ["#policy", "#about"].includes(location.hash) ? "" : location.hash,
  );
  const [modules, setModules] = useState(null);
  const [catalogue, setCatalogue] = useState(null);
  const [failed, setFailed] = useState(false);
  const [limit, setLimit] = useState(12);
  const [route, query] = hash.slice(1).split("?");
  const params = new URLSearchParams(query);
  const adminLogin = route === "admin-login";
  const loggingIn = !catalogueOnly && (route === "login" || adminLogin),
    directory = route === "modules",
    browse = route === "browse",
    preview = route === "preview";
  const filters = { search: params.get("q") || params.get("module") || "" };
  for (const key of choices)
    if (params.has(key)) filters[key] = params.get(key);
  const intent = params.has("request") ? "request" : params.get("intent");
  const resource = params.get("resource");
  const item = catalogue?.listings.find((x) => x.id === resource);
  const moduleFor = (x) => catalogue.modules.find((m) => m.id === x.moduleId);
  const back = link("browse", searchParams(filters));
  const previewLink = (id) => {
    const q = searchParams(filters);
    q.set("resource", id);
    return link("preview", q);
  };
  const login = (action) => {
    const q = searchParams(filters);
    if (action) q.set("intent", action);
    if (preview && resource) q.set("resource", resource);
    if (preview && item) {
      q.set("forCode", moduleFor(item).code);
      if (action === "request") q.set("forKind", item.kind);
    }
    return link("login", q);
  };
  const request = () => {
    location.hash = login("request");
  };
  const filter = (values) => {
    const next = link("browse", searchParams(values));
    history.replaceState(null, "", next);
    setLimit(12);
    setHash(next);
  };
  useEffect(() => {
    function navigate() {
      if (["#policy", "#about"].includes(location.hash)) return;
      clear();
      setHash(location.hash);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [clear]);
  useEffect(() => {
    const anchor =
      ["faculties", "how-it-works"].includes(route) &&
      document.getElementById(route);
    if (anchor) anchor.scrollIntoView();
    else window.scrollTo(0, 0);
    if (["#policy", "#about"].includes(location.hash)) return;
    document.title =
      (loggingIn
        ? adminLogin
          ? "Admin login"
          : "Student login"
        : directory
          ? "Modules"
          : browse
            ? "Browse"
            : preview
              ? "Preview"
              : "University of Vavuniya") + " · NoteNest";
    return () => {
      document.title = "NoteNest · University of Vavuniya";
    };
  }, [route, resource]);
  async function loadModules() {
    setFailed(false);
    try {
      if (browse || preview) setCatalogue(await api("catalogue"));
      else setModules((await api("modules")).modules);
    } catch {
      setFailed(true);
    }
  }
  useEffect(() => {
    if (
      !loggingIn ||
      (!adminLogin && intent === "request" && !modules && !catalogue)
    )
      loadModules();
  }, [route, intent, catalogueVersion]);
  const returnLink = resource
    ? previewLink(resource)
    : intent === "request" ||
        intent === "browse" ||
        filters.search ||
        filters.faculty
      ? back
      : "#home";
  const target = params.get("forCode") || filters.search;
  const directoryModules = catalogue?.modules || modules || [];
  const { code: requestCode } = requestDefaults(target, directoryModules);
  // The lightweight directory only exposes module codes, not database IDs.
  const requestModule = directoryModules.find((m) => m.code === requestCode);
  const loginContext = {
    intent,
    resource,
    filters,
    requestSearch: target,
    requestKind: params.get("forKind") || filters.type,
    limit,
  };
  return (
    <div className="publicSite" id="home">
      <div className="publicBar" role="banner">
        <div className="wrap publicNav">
          <a href="#home" aria-label="NoteNest home">
            {logo}
          </a>
          {loggingIn ? (
            <a className="homeLink" href={returnLink}>
              <Icon name="back" size={18} />
              {resource
                ? "Back to preview"
                : returnLink === "#home"
                  ? "Back to home"
                  : "Back to results"}
            </a>
          ) : (
            <>
              <nav aria-label="Main navigation">
                {[
                  ["home", "Home"],
                  ["browse", "Browse"],
                  ["faculties", "Faculties"],
                  catalogueOnly ? ["modules","Modules"] : ["login?intent=upload", "Upload"],
                ].map(([id, title]) => (
                  <a
                    key={id}
                    href={"#" + id}
                    aria-current={
                      (directory
                        ? "faculties"
                        : preview
                          ? "browse"
                          : route || "home") === id
                        ? "location"
                        : undefined
                    }
                  >
                    {title}
                  </a>
                ))}
              </nav>
              {!catalogueOnly && <a
                className="loginLink"
                href={
                  preview
                    ? login("resource")
                    : browse
                      ? login("browse")
                      : "#login"
                }
              >
                Log in <Icon name="arrow" size={18} />
              </a>}
            </>
          )}
        </div>
      </div>
      {catalogueOnly && <aside className="demoNotice" aria-label="Project information">
        <strong>Public study catalogue</strong> <span>Browse sample notes and download free PDFs. Accounts and uploads are available in the full project.</span>
      </aside>}
      {hosted && (
        <aside className="demoNotice" aria-label="Project information">
          <strong>University project</strong>{" "}
          <span>
            Payments are simulated. Use fictional details and sample IDs only.
          </span>
        </aside>
      )}
      {loggingIn ? (
        <Auth
          key={hash}
          hosted={hosted}
          send={send}
          error={error}
          clear={clear}
          admin={adminLogin}
          alternateLink={link(adminLogin ? "login" : "admin-login", params)}
          moduleCode={requestCode}
          moduleSubject={requestModule?.subject}
          requestKind={loginContext.requestKind}
          intent={adminLogin ? undefined : intent}
          onLogin={(body) => onLogin(body, loginContext)}
        />
      ) : directory ? (
        <Directory
          params={params}
          modules={modules}
          failed={failed}
          retry={loadModules}
        />
      ) : browse || preview ? (
        failed ? (
          <main className="wrap guestStudy">
            <p role="alert">
              The catalogue could not be loaded.{" "}
              <button onClick={loadModules}>Try again</button>
            </p>
          </main>
        ) : !catalogue ? (
          <main className="wrap guestStudy">
            <p role="status">Loading resources…</p>
          </main>
        ) : preview ? (
          item ? (
            <GuestPreview
              key={resource}
              item={item}
              module={moduleFor(item)}
              back={back}
              login={login}
              request={catalogueOnly ? undefined : request}
            />
          ) : (
            <main className="wrap guestStudy">
              <p>This resource is no longer available.</p>
              <a href={back}>← Back to results</a>
            </main>
          )
        ) : (
          <main className="wrap guestStudy">
            <Browse
              guest
              {...catalogue}
              filters={filters}
              filter={filter}
              request={catalogueOnly ? undefined : request}
              limit={limit}
              more={() => setLimit((n) => n + 12)}
              cards={(list) =>
                list.map((x) => (
                  <ResourceCard
                    key={x.id}
                    item={x}
                    module={moduleFor(x)}
                    open={() => {
                      location.hash = previewLink(x.id);
                    }}
                  />
                ))
              }
            />
          </main>
        )
      ) : (
        <Home modules={modules} />
      )}
    </div>
  );
}
