// Store decision snapshots separately from editable listings and private ID files.
async function migrate({transaction}) {
  await transaction(async ({sql,insert,lock}) => {
    if ((await sql("SELECT id FROM siteFlags WHERE id='approval-history-v1'" + lock)).length) return;
    await insert("siteFlags",{id:"approval-history-v1",enabled:1});
    const recorded = new Set();
    const alerts = await sql(`SELECT a.recipient,a.kind,a.createdAt,a.message,u.name
      FROM alerts a JOIN users u ON u.id=a.recipient
      WHERE a.kind IN ('seller-approved','seller-rejected')`);
    for (const a of alerts) {
      recorded.add(a.recipient);
      await insert("approvalLog", {
        subjectId:a.recipient, sellerName:a.name, category:"Seller verification",
        outcome:a.kind==="seller-approved" ? "Approved" : "Rejected",
        reason:a.message?.split("Reason: ").slice(1).join("Reason: ") || null,
        decidedAt:a.createdAt, legacy:1,
      });
    }
    for (const u of await sql("SELECT id,name,verification FROM users WHERE verification IN ('Verified','Rejected') AND role IN ('Seller','Buyer')")) {
      if (!recorded.has(u.id)) await insert("approvalLog", {
        subjectId:u.id,sellerName:u.name,category:"Seller verification",
        outcome:u.verification==="Verified" ? "Approved":"Rejected",legacy:1,
      });
    }
    const papers = await sql(`SELECT l.id,l.title,l.kind,l.status,u.name FROM listings l
      JOIN users u ON u.id=l.owner WHERE l.kind IN ('Past paper','ICA paper')
      AND l.proofKey IS NOT NULL AND l.status IN ('Published','Rejected') AND u.role<>'Sample'`);
    for (const x of papers) await insert("approvalLog", {
      subjectId:x.id,sellerName:x.name,category:x.kind,title:x.title,
      outcome:x.status==="Published" ? "Approved":"Rejected",legacy:1,
    });
  });
}

async function record({sql,insert}, reviewer, subject, ok, reason) {
  const paper = !!subject.owner;
  const [seller] = await sql("SELECT name FROM users WHERE id=?", subject.owner || subject.id);
  const [submission] = await sql(paper
    ? "SELECT createdAt FROM paperSubmissions WHERE id=?"
    : "SELECT createdAt FROM identityClaims WHERE id=?", subject.id);
  await insert("approvalLog", {
    subjectId:subject.id, sellerName:seller.name,
    category:paper ? subject.kind : "Seller verification", title:paper ? subject.title : null,
    outcome:ok ? "Approved":"Rejected", reason:reason || null,
    submittedAt:submission?.createdAt ?? null, decidedAt:Date.now(),
    reviewerId:reviewer.id, reviewerName:reviewer.name, reviewerEmail:reviewer.email,
  });
}
module.exports={migrate,record};
