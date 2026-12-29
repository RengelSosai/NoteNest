const { balance } = require("./balances");
const methods = require("../../shared/paymentMethods.json");
// Simulated ledger only. Never accept card details or call a payment provider.
module.exports = async function mockCheckout({
  sql,
  insert,
  lock,
  body: b,
  user: u,
  listing,
  check,
}) {
  const id = listing.id;
  // Serialize purchases that share either account, then recheck the listing.
  const people = await sql(
    "SELECT id,name FROM users WHERE id IN (?,?) AND active=1 ORDER BY id" +
      lock,
    u.id,
    listing.owner,
  );
  const [x] = await sql("SELECT * FROM listings WHERE id=?" + lock, id);
  check(
    people.length === 2 &&
      x &&
      x.owner === listing.owner &&
      x.status === "Published" &&
      b.confirmed === true &&
      Number(b.price) === x.price,
    "Listing changed or unavailable. Refresh and retry.",
    409,
  );
  check(
    x.price === 0 ||
      (typeof b.method === "string" && Object.hasOwn(methods, b.method)),
    "Choose a simulated payment method.",
    400,
  );
  // Take names, module and price from the database, never the checkout form.
  const [details] = await sql(
    "SELECT m.code AS moduleCode,u.name AS sellerName FROM modules m JOIN users u ON u.id=? WHERE m.id=?",
    x.owner,
    x.moduleId,
  );
  check(details, "Resource unavailable.", 409);
  const receipt = {
    paymentMethod: x.price ? b.method : null,
    moduleCode: details.moduleCode,
    buyerName: u.name,
    sellerName: details.sellerName,
    resourceKind: x.kind,
  };
  const previous = (
    await sql(
      "SELECT id,amount FROM purchases WHERE buyer=? AND listing=?",
      u.id,
      id,
    )
  )[0];
  check(
    !previous || (previous.amount === 0 && x.price > 0),
    "Already in your Library.",
    409,
  );
  let buyerAfter, sellerAfter;
  if (x.price) {
    const funds = await balance(sql, u.id, "Buyer");
    check(
      funds.available >= x.price,
      "Insufficient demo funds. Add demo funds before confirming.",
      409,
    );
    const earnings = await balance(sql, x.owner, "Seller");
    buyerAfter = funds.available - x.price;
    sellerAfter = earnings.available + x.price;
  }
  let transactionId;
  if (previous) {
    // An older free addition is not proof of payment for a repriced item.
    const update = await sql(
      "UPDATE purchases SET amount=?,createdAt=?,title=?,paymentMethod=?,moduleCode=?,buyerName=?,sellerName=?,resourceKind=? WHERE id=? AND amount=0",
      x.price,
      Date.now(),
      x.title,
      receipt.paymentMethod,
      receipt.moduleCode,
      receipt.buyerName,
      receipt.sellerName,
      receipt.resourceKind,
      previous.id,
    );
    check(
      (update.affectedRows ?? update.changes) === 1,
      "This purchase has already been recorded.",
      409,
    );
    transactionId = previous.id;
  } else {
    transactionId = await insert("purchases", {
      buyer: u.id,
      seller: x.owner,
      listing: id,
      title: x.title,
      amount: x.price,
      ...receipt,
    });
  }
  if (x.price)
    await insert("demoTransfers", {
      id: transactionId,
      buyer: u.id,
      seller: x.owner,
      amount: x.price,
      buyerAfter,
      sellerAfter,
    });
  const [settings] = await sql(
    "SELECT saleAlerts FROM profiles WHERE id=?",
    x.owner,
  );
  if (settings?.saleAlerts !== 0)
    await insert("alerts", {
      recipient: x.owner,
      message: x.price
        ? "Demo payment received · LKR " + x.price + " · " + x.title
        : "Added to a free library · " + x.title,
    });
  return transactionId;
};
