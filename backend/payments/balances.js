// Only new, completed transfers affect demo balances. Each transfer is stored
// once under its purchase ID, representing both sides of the same movement.

async function balance(sql, id, role) {
  if (role === "Seller") {
    const [sales] = await sql(
      "SELECT COALESCE(SUM(amount),0) AS earned FROM demoTransfers WHERE seller=?",
      id,
    );
    return { available: Number(sales.earned), opening: 0 };
  }
  const [funds] = await sql(
    `SELECT demoOpening AS opening,
      (SELECT COALESCE(SUM(amount),0) FROM demoTopups WHERE buyer=users.id) AS added,
      (SELECT COALESCE(SUM(amount),0) FROM demoTransfers WHERE buyer=users.id) AS spent
     FROM users WHERE id=?`,
    id,
  );
  const opening = Number(funds.opening);
  return {
    available: opening + Number(funds.added) - Number(funds.spent),
    opening,
    added: Number(funds.added),
    spent: Number(funds.spent),
  };
}

async function addFunds({ sql, insert, lock }, user, body, check) {
  check(user.role === "Buyer");
  check(
    body.confirmed === true &&
      Number.isInteger(body.amount) &&
      body.amount > 0 &&
      body.amount <= 1000000,
    "Choose a whole amount between LKR 1 and LKR 1,000,000.",
    400,
  );
  check(
    typeof body.reference === "string" &&
      /^[a-f0-9-]{36}$/i.test(body.reference),
    "Refresh and try again.",
    400,
  );
  await sql("SELECT id FROM users WHERE id=?" + lock, user.id);
  const current = await balance(sql, user.id, "Buyer");
  check(
    current.available + body.amount <= 10000000,
    "The demo balance limit is LKR 10,000,000.",
    400,
  );
  await insert("demoTopups", {
    id: body.reference,
    buyer: user.id,
    amount: body.amount,
    buyerAfter: current.available + body.amount,
  });
}
module.exports = { balance, addFunds };
