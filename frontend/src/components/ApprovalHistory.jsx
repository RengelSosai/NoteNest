import React, {useState} from "react";

const dateTime = new Intl.DateTimeFormat("en-GB", {dateStyle:"medium", timeStyle:"short"});
export const approvalDate = time => time == null ? "Not recorded" : dateTime.format(Number(time));
function localDate(time) {
  const date = new Date(Number(time));
  return [date.getFullYear(), date.getMonth()+1, date.getDate()].map(n=>String(n).padStart(2,"0")).join("-");
}

export default function ApprovalHistory({sellers,papers,history,children}) {
  const [tab,select] = useState("Pending");
  const [query,search] = useState("");
  const [from,setFrom] = useState("");
  const [to,setTo] = useState("");
  const pending = tab === "Pending";
  const sets = {
    Pending:[...sellers,...papers],
    Approved:history.filter(x=>x.outcome==="Approved"),
    Rejected:history.filter(x=>x.outcome==="Rejected"),
    "All History":history,
  };
  const invalid = !!from && !!to && from > to;
  function matches(x) {
    const time = pending ? x.submittedAt : x.decidedAt;
    if (from || to) {
      if (time == null) return false;
      const day = localDate(time);
      if ((from && day < from) || (to && day > to)) return false;
    }
    return [x.sellerName || x.name,x.title,x.category || x.kind || "Seller verification",
      x.reviewerName,x.reviewerEmail,x.reason,x.outcome,x.registration]
      .join(" ").toLowerCase().includes(query.trim().toLowerCase());
  }
  const rows = sets[tab].filter(matches);
  const dateLabel = pending ? "Submitted" : "Decided";
  return (
    <section className="decisions">
      <div className="decisionTabs" role="group" aria-label="Approval status">
        {Object.entries(sets).map(([label,items])=>
          <button key={label} aria-pressed={label===tab} onClick={()=>select(label)}>
            {label} <span>{items.length}</span>
          </button>)}
      </div>
      <div className="decisionFilters">
        <label>Search<input type="search" placeholder="Seller, paper or request type" value={query} onChange={e=>search(e.target.value)} /></label>
        <label>{dateLabel} from<input type="date" value={from} onChange={e=>setFrom(e.target.value)} /></label>
        <label>{dateLabel} to<input type="date" value={to} onChange={e=>setTo(e.target.value)} /></label>
        <button onClick={()=>{search("");setFrom("");setTo("");}}>Clear filters</button>
      </div>
      {invalid ? <p role="alert">Choose an end date on or after the start date.</p> :
        !rows.length ? <p className="decisionEmpty" role="status">
          {sets[tab].length ? "No results match these filters." : pending ?
          "No student IDs or papers are awaiting review." : "No decisions recorded in this view yet."}
        </p> : pending ? children(sellers.filter(matches),papers.filter(matches)) :
        rows.map(x=><article className="decisionRecord" key={x.id}>
          <div className="decisionHeading">
            <span className={x.outcome==="Approved" ? "accepted" : "declined"}>{x.outcome}</span>
            <strong>{x.category}</strong>
            {!!x.legacy && <small>Recovered record</small>}
          </div>
          <h3>{x.title || x.sellerName}</h3>
          <dl>
            {x.title && <div><dt>Seller</dt><dd>{x.sellerName}</dd></div>}
            <div><dt>Submitted</dt><dd>{approvalDate(x.submittedAt)}</dd></div>
            <div><dt>Decision date</dt><dd>{approvalDate(x.decidedAt)}</dd></div>
            <div><dt>Reviewed by</dt><dd>{x.reviewerName || "Not recorded"}{x.reviewerEmail && <small>{x.reviewerEmail}</small>}</dd></div>
          </dl>
          {x.outcome==="Rejected" && <p><b>Rejection reason</b> · {x.reason || "Not recorded"}</p>}
        </article>)}
    </section>
  );
}
