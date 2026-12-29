import React, { useState } from "react";
import faculties from "../../../database/faculties.json";

export const cleanCode = text => String(text || "").replace(/[\s-]/g, "").toUpperCase();
export function moduleMatches(m, query) {
  return cleanCode(m.code).includes(cleanCode(query)) ||
    m.subject.toLowerCase().includes(query.trim().toLowerCase());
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
  const options = modules.filter(m => (!faculty || m.faculty === faculty) && moduleMatches(m,query));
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
      </div>
      <label>Module
        <select name="moduleId" value={chosen?.id || ""} required={!unlisted}
          onChange={e => {setSelection(e.target.value); setQuery("");}}>
          <option value="">{unlisted ? "Request " + code + " as a new module" :
            options.length ? "Choose a module (" + options.length + ")" : "No matching modules"}</option>
          {options.map(m => <option key={m.id} value={m.id}>{m.code} · {m.subject}</option>)}
        </select>
      </label>
      {unlisted && <input type="hidden" name="requestedCode" value={code} />}
      <small aria-live="polite">
        {unlisted ? "This request will go to the admin and sellers. Sellers can respond once the admin adds " + code + "." :
          chosen ? [chosen.faculty, "Year " + chosen.year, "Semester " + chosen.semester].join(" · ") :
          faculty && !options.length ? "Select All faculties to search the full directory." :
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
