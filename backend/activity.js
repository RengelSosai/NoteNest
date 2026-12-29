// Changes that cannot be reconstructed from the current record alone.
// History is scoped by ownership in the database, including hidden or deleted items.
function record(insert, category, subjectId, summary) {
  return insert("activityLog", {category, subjectId, summary});
}

async function history(sql, user) {
  const admin = user.role === "Admin", buyer = user.role === "Buyer";
  const scope = admin ? "reports" : buyer ? "requests" : "listings";
  const events = await sql(
    `SELECT a.subjectId,a.createdAt,a.summary FROM activityLog a
     JOIN ${scope} s ON a.subjectId=s.id
     WHERE a.category=? ${admin ? "" : buyer ? "AND s.buyer=?" : "AND s.owner=?"}
     ORDER BY a.createdAt DESC,a.id DESC`,
    scope, ...(admin ? [] : [user.id]),
  );
  if (admin) return {events};
  if (buyer) return {
    events,
    records: await sql(
      "SELECT id,title,kind,createdAt,status,moduleId,requestedCode,matchId FROM requests WHERE buyer=?",
      user.id),
    topups: await sql("SELECT id,createdAt,amount,buyerAfter FROM demoTopups WHERE buyer=?", user.id),
  };
  return {
    events,
    records: await sql(
      "SELECT id,title,kind,createdAt,price,status,moduleId FROM listings WHERE owner=?", user.id),
  };
}

async function reports(sql) {
  return sql(`SELECT r.*,COALESCE(l.title,q.title) AS targetTitle,u.name AS reportedBy
    FROM reports r LEFT JOIN users u ON r.author=u.id
    LEFT JOIN listings l ON r.category='listings' AND l.id=r.target
    LEFT JOIN requests q ON r.category='requests' AND q.id=r.target
    ORDER BY r.createdAt DESC`);
}

module.exports = {record, history, reports};
