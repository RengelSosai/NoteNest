import React, { useState } from "react";
import faculties from "../../../database/faculties.json";

export const cleanCode = text => String(text || "").replace(/[\s-]/g, "").toUpperCase();
export function moduleMatches(m, query) {
  return cleanCode(m.code).includes(cleanCode(query)) ||
    m.subject.toLowerCase().includes(query.trim().toLowerCase());
}

export function inTerm(module, filters) {
  return (!filters.year || String(module.year) === filters.year) &&
    (!filters.semester || String(module.semester) === filters.semester);
}

export function TermFilters({value, onChange}) {
  return <>
    <label>Year
      <select aria-label="Year" value={value.year || ""} onChange={e => onChange({...value, year:e.target.value})}>
        <option value="">All years</option>
        {[1,2,3,4].map(n => <option key={n} value={n}>Year {n}</option>)}
      </select>
    </label>
    <label>Semester
      <select aria-label="Semester" value={value.semester || ""} onChange={e => onChange({...value, semester:e.target.value})}>
        <option value="">Both semesters</option>
        {[1,2].map(n => <option key={n} value={n}>Semester {n}</option>)}
      </select>
    </label>
  </>;
}

export function ModuleOptions({modules}) {
  const grouped = new Map();
  for (const m of [...modules].sort((a,b) => a.year-b.year || a.semester-b.semester || a.code.localeCompare(b.code))) {
    const label = m.year && m.semester ? "Year " + m.year + " · Semester " + m.semester : "Other modules";
    if (!grouped.has(label)) grouped.set(label,[]);
    grouped.get(label).push(m);
  }
  return [...grouped].map(([label, group]) => <optgroup label={label} key={label}>
    {group.map(m => <option key={m.id} value={m.id}>{m.code} · {m.subject}</option>)}
  </optgroup>);
}

export function ModuleSuggestions({modules}) {
  return <datalist id="module-suggestions">
    {modules?.map(m => <option key={m.code} value={m.code}>{m.subject}</option>)}
  </datalist>;
}

export default function ModulePicker({modules, current, missingCode = "", allowMissing = false, askAdmin}) {
  const [requested, setRequested] = useState("");
  const [faculty, setFaculty] = useState("");
  const [query, setQuery] = useState(missingCode);
  const [selection, setSelection] = useState(current || "");
  const [term, setTerm] = useState({});
  const options = modules.filter(m => inTerm(m,term) && (!faculty || m.faculty === faculty) && moduleMatches(m,query));
  const exact = options.find(m => cleanCode(m.code) === cleanCode(query)) ||
    options.find(m => m.subject.toLowerCase() === query.trim().toLowerCase() && options.length === 1);
  const chosen = options.find(m => m.id === selection) || exact;
  const code = cleanCode(query);
  const known = modules.find(m => cleanCode(m.code) === code);
  const newCode = !chosen && !known && !options.length && /^[A-Z]{2,12}[0-9]{2,8}[A-Z]?$/.test(code);
  const unlisted = allowMissing && newCode;
  return (
    <div className="modulePicker">
      <div className="moduleFilters">
        <label>Find a module
          <input type="search" placeholder="Type code or subject" maxLength={120} value={query}
            onChange={e => {setQuery(e.target.value); setSelection("");}} />
        </label>
        <label>Faculty
          <select value={faculty} onChange={e => {setFaculty(e.target.value); setSelection("");}}>
            <option value="">All faculties</option>
            {faculties.map(f => <option key={f}>{f}</option>)}
          </select>
        </label>
        <TermFilters value={term} onChange={value => {setTerm(value); setSelection("");}} />
      </div>
      <label>Module
        <select aria-label="Module" name="moduleId" value={chosen?.id || ""} required={!unlisted}
          onChange={e => {setSelection(e.target.value); setQuery("");}}>
          <option value="">{unlisted ? "Request " + code + " as a new module" :
            options.length ? "Choose a module (" + options.length + ")" : "No matching modules"}</option>
          <ModuleOptions modules={options} />
        </select>
      </label>
      {unlisted && <input type="hidden" name="requestedCode" value={code} />}
      <small aria-live="polite">
        {unlisted ? "This request will go to the admin and sellers. Sellers can respond once the admin adds " + code + "." :
          chosen ? [chosen.faculty, "Year " + chosen.year, "Semester " + chosen.semester].join(" · ") :
          (faculty || term.year || term.semester) && !options.length ? "Clear the year, semester or faculty filter to search more modules." :
          allowMissing ? "Missing module? Type its full code above, for example TICT3153." :
          !options.length ? "Check the code or ask an admin to add the module before publishing." :
          "Type a full code to select it, or choose from the list."}
      </small>
      {askAdmin && newCode && (requested === code ?
        <p role="status">Waiting for an admin to add {code}. Your form will update automatically.</p> :
        <button type="button" onClick={async () => {
          if (await askAdmin(code)) setRequested(code);
        }}>Ask admin to add {code}</button>)}
    </div>
  );
}
