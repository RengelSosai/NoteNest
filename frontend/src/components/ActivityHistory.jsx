import React, {useState} from "react";
import {alertTitles,BuyerLink} from "./Notifications";
import {approvalDate} from "./ApprovalHistory";
import methods from "../../../shared/paymentMethods.json";

const sections = {
  Admin:["Transactions","Notifications","Reports"],
  Buyer:["Requests","Notifications","Transactions"],
  Seller:["Uploads","Sales","Notifications"],
};
export function historyCategory(role, page) {
  const name = page === "Listings" ? "Uploads" : page;
  return sections[role].includes(name) ? name : null;
}
const money = amount => "LKR " + Number(amount).toLocaleString("en-US");
const join = (...parts) => parts.filter(Boolean).join(" · ");
const dayKey = stamp => {
  const d = new Date(Number(stamp));
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,"0")).join("-");
};
const icons = {
  Requests:"M3 4h18v13H9l-5 4v-4H3z M8 9h8 M8 13h4",
  Notifications:"M4 17h16l-2-3V9a6 6 0 0 0-12 0v5z M10 20a2.5 2.5 0 0 0 4 0 M12 2v1",
  Transactions:"M5 3h14v18l-3-2-4 2-4-2-3 2z M9 8h6 M9 12h4",
  Sales:"M3 6h17v14H3z M4 6V4l13-2v4 M20 10h-5a3 3 0 0 0 0 6h5 M15 13h.1",
  Reports:"M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0",
  Uploads:"M12 16V3 M6 9l6-6 6 6 M4 15v6h16v-6",
};

function records(data, published) {
  const {user,orders,alerts,modules,activity,reports} = data;
  const {role} = user;
  const byId = new Map(published.map(x=>[x.id,x]));
  const codes = new Map(modules.map(m=>[m.id,m.code]));
  const updates = new Map();
  for (const event of activity.events) {
    if (!updates.has(event.subjectId)) updates.set(event.subjectId,[]);
    updates.get(event.subjectId).push(event);
  }
  const withEvents = (row,first) => {
    const changes = updates.get(row.id) || [];
    const times = [...changes,{createdAt:row.createdAt,summary:first}];
    return {...row,time:times[0].createdAt,times};
  };
  const result = {};
  result.Notifications = alerts.map(a=>({
    id:a.id, time:a.createdAt, status:a.readAt ? "Read" : "Unread", alert:a,
    title:alertTitles[a.kind] || "Account update", detail:a.message,
    times:a.readAt ? [{createdAt:a.readAt,summary:"Read"},{createdAt:a.createdAt,summary:"Received"}] : [],
  }));
  const payments = orders.map(o=>{
    const who = role === "Admin" ? o.buyerName + " → " + o.sellerName
      : role === "Buyer" ? "From " + o.sellerName : "To " + o.buyerName;
    return {
      id:o.id, title:o.title, time:o.createdAt,
      status:o.amount ? "Paid" : "Free", amount:o.amount ? money(o.amount) : "Free",
      detail:join(o.moduleCode, who, o.amount ? methods[o.paymentMethod] : "Added to library"),
      reference:"NN-" + o.id.replaceAll("-","").slice(0,12).toUpperCase(), receipt:o.id,
    };
  });
  result[role === "Seller" ? "Sales" : "Transactions"] = payments;
  if (role === "Admin") {
    result.Reports = reports.map(r=>withEvents({
      ...r,title:r.targetTitle || "Unavailable item",
      detail:join(r.category === "requests" ? "Request" : "Listing",
        "Reported by " + (r.author==="guest" ? "a guest" : r.reportedBy || "a member"),r.reason),
    },"Report submitted"));
  } else if (role === "Buyer") {
    for (const t of activity.topups) payments.push({
      id:t.id,title:"Demo funds added",time:t.createdAt,status:"Top-up",amount:"+ " + money(t.amount),
      detail:"New balance · " + money(t.buyerAfter),
    });
    result.Requests = activity.records.map(r=>{
      const item = byId.get(r.matchId);
      const live = item && item.moduleId===r.moduleId && item.kind===r.kind;
      return withEvents({
        ...r, status:r.status==="Open" ? (live ? "Responded" : "Pending") : r.status,
        detail:join(r.requestedCode || codes.get(r.moduleId),r.kind,live ? "Match · " + item.title :
          r.requestedCode ? "Awaiting module approval" : r.matchId ? "Previous match unavailable" : ""),
        alert:live ? {kind:"request-match",listingId:r.matchId} : null,
      },"Request posted");
    });
  } else {
    result.Uploads = activity.records.map(l=>withEvents({
      ...l,detail:join(codes.get(l.moduleId),l.kind,l.price ? money(l.price) : "Free"),
    },"Uploaded"));
  }
  return result;
}

function badge(status) {
  if (["Paid","Published","Fulfilled","Restored","Responded","Top-up"].includes(status)) return "positive";
  if (["Removed","Rejected","Hidden","Deleted"].includes(status)) return "warning";
  return ["Pending","Unread"].includes(status) ? "attention" : "";
}

export default function ActivityHistory({data, initial, open, select, published}) {
  const role = data.user.role;
  const tabs = sections[role];
  const active = tabs.includes(initial) ? initial : tabs[0];
  const [filters,setFilters] = useState({});
  const [limit,setLimit] = useState(25);
  const [expanded,expand] = useState(false);
  const {query="",status="",from="",to=""} = filters;
  const update = next => {setFilters(next); setLimit(25);};
  const field = key => ({value:filters[key] || "",onChange:e=>update({...filters,[key]:e.target.value})});
  const sets = records(data,published);
  const source = sets[active];
  const invalid = from && to && from > to;
  const found = source.filter(r=>{
    if (status && status !== r.status) return false;
    const dates = [r.time,...(r.times || []).map(x=>x.createdAt)];
    if ((from || to) && !dates.some(t=>(!from || dayKey(t)>=from) && (!to || dayKey(t)<=to))) return false;
    return [r.title,r.detail,r.status,r.reference,r.amount,...(r.times || []).map(x=>x.summary)]
      .join(" ").toLowerCase().includes(query.trim().toLowerCase());
  }).sort((a,b)=>b.time-a.time);

  return <div className="activity">
    <div className="activityMenu">
      <div className="activityTabs" role="group" aria-label={role+" history"}>
        {tabs.map(t=><button key={t} aria-pressed={t===active}
          onClick={()=>{select(t);update({});}}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={icons[t]}/>
          </svg>
          {t}<span>{sets[t].length}</span>
        </button>)}
      </div>
    </div>
    <div className={"activityFilters"+(expanded ? " expanded" : "")}>
      <label>Search<input type="search" placeholder={"Search "+active.toLowerCase()} {...field("query")} /></label>
      <button className="toggleFilters" aria-expanded={expanded} onClick={()=>expand(!expanded)}>
        {expanded ? "Hide filters" : (status || from || to ? "Filters applied" : "Filters")}
      </button>
      <label>Status<select {...field("status")}>
        <option value="">All statuses</option>
        {[...new Set(source.map(x=>x.status))].sort().map(s=><option key={s}>{s}</option>)}
      </select></label>
      <label>From<input type="date" {...field("from")}/></label>
      <label>To<input type="date" {...field("to")}/></label>
      <button onClick={()=>update({})}>Clear filters</button>
    </div>
    {invalid ? <p role="alert">Choose an end date on or after the start date.</p> :
      !found.length ? <div className="activityEmpty" role="status">
        {source.length ? <><strong>No matching records</strong><button onClick={()=>update({})}>Clear filters</button></> :
        <><strong>No {active.toLowerCase()} yet</strong>
          <p>Your {active.toLowerCase()} will appear here.</p></>}
      </div> : <>
        <div className="activityCaption">
          <h2>{active} <span aria-live="polite">({found.length})</span></h2>
          <span>Newest first{["Transactions","Sales"].includes(active) && " · Demo payments"}</span>
        </div>
        <ol className="activityList">
          {found.slice(0,limit).map(r=><li key={active+":"+r.id}>
            <time dateTime={new Date(Number(r.time)).toISOString()}>{approvalDate(r.time)}</time>
            <div className="activityText">
              <strong>{r.title}</strong>
              <p>{r.detail}</p>
              {r.reference && <span>{r.reference}</span>}
              {r.times?.length>1 && <details>
                <summary>View timeline</summary>
                {r.times.map((e,i)=><p key={i}><b>{approvalDate(e.createdAt)}</b> · {e.summary}</p>)}
              </details>}
            </div>
            <div className="activityStatus">
              {r.amount && r.amount!=="Free" && <strong>{r.amount}</strong>}
              <span className={badge(r.status)}>{r.status}</span>
            </div>
            {r.receipt && <button onClick={()=>open(r.receipt,"Receipt")}>
              {r.status==="Free" ? "View details" : "View receipt"}
            </button>}
            {r.alert && <BuyerLink alert={r.alert} user={data.user} published={published} open={open}/>}
          </li>)}
        </ol>
        {found.length>limit && <button onClick={()=>setLimit(limit+25)}>Show more</button>}
      </>}
  </div>;
}
