// Keep public feedback separate from names, account IDs and transaction details.
const ratingColumns =
  "COALESCE(rv.total,0) AS reviewCount,rv.average AS rating";
const ratingJoin = `LEFT JOIN (
  SELECT r.listing, COUNT(*) AS total, ROUND(AVG(r.stars),1) AS average
  FROM resourceReviews r JOIN users reviewer ON reviewer.id=r.buyer AND reviewer.active=1
  GROUP BY r.listing
) rv ON rv.listing=l.id`;

async function eligible(sql, user, listing) {
  if (user?.role !== "Buyer" || listing.owner === user.id) return false;
  const paid = await sql(
    "SELECT id FROM purchases WHERE buyer=? AND listing=? AND amount>0",
    user.id,
    listing.id,
  );
  if (paid.length) return true;
  if (listing.price !== 0) return false;
  return (
    (
      await sql(
        "SELECT id FROM resourceDownloads WHERE buyer=? AND listing=?",
        user.id,
        listing.id,
      )
    ).length > 0
  );
}

async function reviewsFor(sql, user, listing) {
  const rows = await sql(
    `SELECT r.stars,r.feedback,r.createdAt,r.buyer
    FROM resourceReviews r JOIN users u ON u.id=r.buyer
    WHERE r.listing=? AND u.active=1 ORDER BY r.createdAt DESC,r.id`,
    listing.id,
  );
  return {
    eligible: await eligible(sql, user, listing),
    reviews: rows.map(({ buyer, ...entry }) => ({
      ...entry,
      mine: buyer === user?.id,
    })),
  };
}

async function saveReview({ sql, insert, lock }, user, body, check) {
  const [listing] = await sql(
    `SELECT l.id,l.price,l.owner FROM listings l JOIN users u ON u.id=l.owner
    WHERE l.id=? AND l.status='Published' AND u.active=1` + lock,
    body.id,
  );
  check(
    listing && (await eligible(sql, user, listing)),
    "Download this free PDF while signed in or complete a simulated purchase before reviewing.",
  );
  const { stars, comment = "" } = body;
  check(
    Number.isInteger(stars) && stars >= 1 && stars <= 5,
    "Choose a rating from 1 to 5.",
    400,
  );
  check(
    typeof comment === "string" && comment.trim().length <= 500,
    "Use up to 500 characters for your review.",
    400,
  );
  const [existing] = await sql(
    "SELECT id FROM resourceReviews WHERE listing=? AND buyer=?",
    listing.id,
    user.id,
  );
  if (existing)
    await sql(
      "UPDATE resourceReviews SET stars=?,feedback=?,createdAt=? WHERE id=?",
      stars,
      comment.trim(),
      Date.now(),
      existing.id,
    );
  else
    await insert("resourceReviews", {
      listing: listing.id,
      buyer: user.id,
      stars,
      feedback: comment.trim(),
    });
}

// Count repeat downloads, but store just one qualification per buyer and resource.
async function countDownload({ sql, insert }, listing, buyer) {
  await sql(
    "UPDATE listings SET downloads=COALESCE(downloads,0)+1 WHERE id=?",
    listing,
  );
  if (
    buyer &&
    !(
      await sql(
        "SELECT id FROM resourceDownloads WHERE listing=? AND buyer=?",
        listing,
        buyer,
      )
    ).length
  )
    await insert("resourceDownloads", { listing, buyer });
}

async function analytics(sql) {
  const [totals] = await sql(`SELECT
    (SELECT COUNT(*) FROM users WHERE role IN ('Buyer','Seller')) AS members,
    (SELECT COALESCE(SUM(downloads),0) FROM listings) AS downloads,
    (SELECT COALESCE(SUM(amount),0) FROM purchases WHERE amount>0) AS revenue`);
  const popular = await sql(`SELECT m.code,m.subject,SUM(l.downloads) AS total
    FROM listings l JOIN modules m ON m.id=l.moduleId GROUP BY m.code,m.subject
    HAVING SUM(l.downloads)>0 ORDER BY total DESC,m.code LIMIT 5`);
  // Six calendar months in Sri Lanka, including this month. Fill empty months with zero.
  const offset = 330 * 60000;
  const now = new Date(Date.now() + offset);
  const months = Array.from({ length: 6 }, (_, i) => {
    const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i - 5, 1);
    return {
      start: start - offset,
      label: new Date(start).toISOString().slice(0, 7),
      members: 0,
      revenue: 0,
    };
  });
  const events = await sql(
    `SELECT createdAt,'members' AS metric,1 AS units FROM users WHERE role IN ('Buyer','Seller') AND createdAt>=?
    UNION ALL SELECT createdAt,'revenue',amount FROM purchases WHERE amount>0 AND createdAt>=?`,
    months[0].start,
    months[0].start,
  );
  for (const event of events) {
    const month = months.findLast((m) => m.start <= Number(event.createdAt));
    if (month) month[event.metric] += Number(event.units);
  }
  return {
    members: Number(totals.members),
    downloads: Number(totals.downloads),
    revenue: Number(totals.revenue),
    popular: popular.map((row) => ({ ...row, total: Number(row.total) })),
    months: months.map(({ label, members, revenue }) => ({
      label,
      members,
      revenue,
    })),
  };
}

module.exports = {
  ratingColumns,
  ratingJoin,
  reviewsFor,
  saveReview,
  countDownload,
  analytics,
};
