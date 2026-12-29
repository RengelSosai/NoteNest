import {ModuleSuggestions, cleanCode} from "./ModulePicker";
import { RatingSummary } from "./Community";
import React from "react";
import faculties from "../../../database/faculties.json";
import { VerifiedSeller } from "./Verification";
import { policyLink } from "./Common";

export const kinds = ["Notes", "Past paper", "ICA paper", "Book"];
export function requestDefaults(search, modules) {
  const term = search?.trim() || "";
  const exact = modules.find(m => cleanCode(m.code) === cleanCode(term) ||
    m.subject.toLowerCase() === term.toLowerCase());
  if (exact) return {code:exact.code,moduleId:exact.id,topic:""};
  // Prefer a real module anywhere in the query. A week number or exam year is a topic.
  const parts = [...term.matchAll(/\b([a-z]{2,12})[ -]?(\d{2,8}[a-z]?)\b/ig)];
  const known = parts.find(p => modules.some(m => cleanCode(m.code) === cleanCode(p[0])));
  const part = known || parts.find(p => !/^(week|lecture|chapter|part|semester|unit|year|paper|topic|lesson|module|section|exam)$/i.test(p[1]) &&
    (!p[0].includes(" ") || (!/^(19|20)\d\d$/.test(p[2]) && p[1].toUpperCase() === p[1])));
  if (!part) return {code:"",topic:term};
  const code = cleanCode(part[0]);
  const m = modules.find(m => cleanCode(m.code) === code);
  return {code,moduleId:m?.id,topic:term.replace(part[0]," ").replace(/^[\s:·-]+|[\s:·-]+$/g,"").trim()};
}

const words = text => text.normalize("NFKC").toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}+#]+/gu," ").trim();
export function guestRequestLabel(code) {
  return code ? "Log in to request " + code : "Log in to request a resource";
}
export function formatPrice(price) {
  return price ? "LKR " + Number(price).toLocaleString("en-US") : "Free";
}
export function pageLabel(x) {
  if (x.kind === "Book") return "Campus pickup";
  return x.pageCount
    ? x.pageCount + (x.pageCount === 1 ? " page" : " pages")
    : "PDF";
}
export function TrustGuide() {
  return (
    <details className="trustGuide">
      <summary>Seller verification, sharing and reports</summary>
      <p>
        An admin reviewed the seller’s student ID and registration details. The
        badge describes the seller. Always check the accuracy of the notes
        yourself.
      </p>
      <p>
        Share your own permitted notes or officially released papers with
        written permission. Selling a paper requires explicit resale permission.
        Keep live assessments and unauthorized copies off NoteNest.
      </p>
      <p>
        Use <strong>Report</strong> on a resource to flag incorrect material,
        copyright concerns or a problem with an assessment. An admin reviews the
        report.
      </p>
      {policyLink}
    </details>
  );
}
export function ResourceCard({ item: x, module: m, open, seller, state }) {
  const book = x.kind === "Book";
  const example = x.owner === "notenest-samples" || !!x.example;
  return (
    <article className="studyCard">
      <div className="studyBody">
        <div className="studyMeta">
          <b>{m.code}</b>
          <span>{x.kind}</span>
          <span>{pageLabel(x)}</span>
        </div>
        <h3>{x.title}</h3>
        <p>
          {m.subject} · Year {m.year} · Semester {m.semester}
        </p>
        <div className="studyCredit">
          <span>{example ? "NoteNest sample" : seller || m.faculty}</span>
          {!!x.sellerVerified && <VerifiedSeller />}
          {state && <strong>{state}</strong>}
          {Number(x.reviewCount) > 0 && <RatingSummary item={x} />}
        </div>
      </div>
      <div className="studyAction">
        <strong className={x.price ? "" : "zeroPrice"}>
          {formatPrice(x.price)}
        </strong>
        <button
          type="button"
          onClick={open}
          aria-label={
            (book ? "View book" : "Preview") + " " + x.title + " · " + m.code
          }
        >
          {book ? "View book" : "Preview"} <span aria-hidden="true">→</span>
        </button>
      </div>
    </article>
  );
}

export function Browse({
  modules,
  listings,
  filters,
  filter,
  cards,
  limit,
  more,
  request,
  guest = false,
  upload,
}) {
  const [expanded, expand] = React.useState(false);
  const extraKeys = ["faculty", "year", "semester"];
  const activeExtras = extraKeys.filter((key) => filters[key]).length;
  const byId = new Map(modules.map((m) => [m.id, m]));
  const term = filters.search?.trim().toLowerCase() || "";
  const { code, moduleId, topic } = requestDefaults(filters.search, modules);
  const tokens = words(moduleId ? topic : term).split(" ").filter(Boolean);
  const results = listings.filter((x) => {
    const m = byId.get(x.moduleId);
    if (!m) return false;
    const searchText = words([m.code, m.subject, x.title, x.kind, x.description].join(" "));
    return (
      (!moduleId || m.id === moduleId) &&
      (cleanCode(m.code).includes(cleanCode(term)) || tokens.every(word => searchText.includes(word))) &&
      (!filters.type || filters.type === x.kind) &&
      (!filters.price || filters.price === (x.price ? "Paid" : "Free")) &&
      ["faculty", "year", "semester"].every(
        (key) => !filters[key] || String(m[key]) === filters[key],
      )
    );
  });
  results.sort((a, b) => {
    const cost =
      filters.sort === "low"
        ? a.price - b.price
        : filters.sort === "high"
          ? b.price - a.price
          : 0;
    const sample = x => Number(!!x.example || x.owner === "notenest-samples");
    const exact = x => Number(!!tokens.length && words(x.title) === tokens.join(" "));
    const selected = x => Number(x.id === filters.listingId);
    return selected(b) - selected(a) || cost || exact(b) - exact(a) || sample(a) - sample(b) ||
      b.createdAt - a.createdAt || a.title.localeCompare(b.title);
  });
  const facets = [
    ["type", "Resource type", "All types", kinds],
    ["price", "Price", "All prices", ["Free", "Paid"]],
    ["faculty", "Faculty", "All faculties", faculties],
    ...["year", "semester"].map((k) => [
      k,
      k === "year" ? "Year" : "Semester",
      k === "year" ? "All years" : "All semesters",
      [...new Set(modules.map((m) => m[k]))].sort((a, b) => a - b),
    ]),
  ];
  const update = (key, value) => filter({ ...filters, listingId:undefined, [key]: value });
  const requestAction = request && (
    <button className="studyPrimary" onClick={request}>
      {guest ? guestRequestLabel(code) : "Request this resource"}
    </button>
  );
  return (
    <div className="browse">
      <div className="browseSearch">
        <div>
          <h1>Find study notes</h1>
          <label className="searchNotes">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6" />
            </svg>
            <input
              type="search"
              list="module-suggestions"
              aria-label="Search by module code, subject or title"
              value={filters.search || ""}
              onChange={(e) => update("search", e.target.value)}
              maxLength="120"
              placeholder="TICT3153, subject or title"
            />
          </label>
          <ModuleSuggestions modules={modules} />
        </div>
        <img src="/books.svg" alt="" />
      </div>
      <div className={"browseFilters" + (expanded ? " filtersExpanded" : "")}>
        {facets.map(([key, label, all, options]) => (
          <label
            key={key}
            className={extraKeys.includes(key) ? "extraFilter" : undefined}
          >
            {label}
            <select
              value={filters[key] || ""}
              onChange={(e) => update(key, e.target.value)}
            >
              <option value="">{all}</option>
              {options.map((v) => (
                <option key={v} value={v}>
                  {key === "year" || key === "semester"
                    ? label + " " + v
                    : {
                        Book: "Books",
                        "Past paper": "Past papers",
                        "ICA paper": "ICA papers",
                      }[v] || v}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className="sortChoice">
          Sort by
          <select
            value={filters.sort || ""}
            onChange={(e) => update("sort", e.target.value)}
          >
            <option value="">Newest</option>
            <option value="low">Lowest price</option>
            <option value="high">Highest price</option>
          </select>
        </label>
        <button
          type="button"
          className="moreFilters"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? "Fewer filters" : "More filters"}
          {activeExtras ? " (" + activeExtras + ")" : ""}
        </button>
      </div>
      <div className="browseTotals">
        <h2 aria-live="polite">
          {results.length} {results.length === 1 ? "resource" : "resources"}
        </h2>
        <button className="clearBrowse" onClick={() => filter({})}>
          Clear filters
        </button>
        {results.length > 0 && (requestAction || upload)}
      </div>
      {!results.length ? (
        <section className="missingResource">
          <h3>
            {code
              ? "No matching resources for " + code
              : "No matching resources"}
          </h3>
          <p>
            {request
              ? code && !moduleId
                ? "You can request this module even though it isn’t listed yet."
                : "Ask other students for what you need. We’ll let you know when a match appears."
              : "Try another module or clear the filters."}
          </p>
          {requestAction || upload}
        </section>
      ) : (
        cards(results.slice(0, limit))
      )}
      {limit < results.length && (
        <button className="more" onClick={more}>
          Show more ({results.length - limit} left)
        </button>
      )}
      <TrustGuide />
    </div>
  );
}
