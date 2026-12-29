const crypto = require("node:crypto"),
  columns = require("./schema");
async function database(dir, url) {
  let sql, close, transaction;
  if (url) {
    const pool = require("mysql2/promise").createPool(url);
    sql = async (q, ...params) => (await pool.execute(q, params))[0];
    close = () => pool.end();
    transaction = async (work) => {
      const conn = await pool.getConnection();
      const run = async (q, ...args) => (await conn.execute(q, args))[0];
      try {
        await conn.beginTransaction();
        const result = await work({
          sql: run,
          insert: (table, data) => insert(table, data, run),
          lock: " FOR UPDATE",
        });
        await conn.commit();
        return result;
      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }
    };
  } else {
    const db = new (process.getBuiltinModule("node:sqlite").DatabaseSync)(
      dir + "/notenest.db",
    );
    sql = async (q, ...params) =>
      db.prepare(q)[/^SELECT/i.test(q) ? "all" : "run"](...params);
    // Use a separate writer so other requests never see a partial checkout.
    const writer = new (process.getBuiltinModule("node:sqlite").DatabaseSync)(
      dir + "/notenest.db",
    );
    const run = async (q, ...args) =>
      writer.prepare(q)[/^SELECT/i.test(q) ? "all" : "run"](...args);
    let previous = Promise.resolve();
    transaction = (work) => {
      const next = previous.then(async () => {
        writer.exec("BEGIN IMMEDIATE");
        try {
          const result = await work({
            sql: run,
            insert: (table, data) => insert(table, data, run),
            lock: "",
          });
          writer.exec("COMMIT");
          return result;
        } catch (error) {
          writer.exec("ROLLBACK");
          throw error;
        }
      });
      previous = next.catch(() => {});
      return next;
    };
    close = () => {
      writer.close();
      db.close();
    };
  }
  for (const [name, fields] of Object.entries(columns))
    await sql(
      "CREATE TABLE IF NOT EXISTS " +
        name +
        " (id VARCHAR(36) PRIMARY KEY,createdAt BIGINT," +
        fields +
        ")",
    );
  // Earlier versions implicitly credited each buyer. Preserve that amount
  // only for existing buyer accounts. Null marks an unfinished migration.
  const openingField = await sql(
    url
      ? "SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='demoOpening'"
      : "SELECT name FROM pragma_table_info('users') WHERE name='demoOpening'",
  );
  if (!openingField.length)
    await sql("ALTER TABLE users ADD COLUMN demoOpening INT");
  await sql(
    `UPDATE users SET demoOpening=CASE
      WHEN role='Buyer'
        OR id IN (SELECT id FROM memberAccess WHERE accessMode IN ('Buyer','Both'))
        OR id IN (SELECT buyer FROM demoTransfers)
        OR id IN (SELECT buyer FROM demoTopups)
      THEN 5000 ELSE 0 END
    WHERE demoOpening IS NULL`,
  );

  for (const [table, column, type] of [
    ["users", "sessionVersion", "INT NOT NULL DEFAULT 0"],
    ["users", "emailVerifiedAt", "BIGINT"],
    ["listings", "pageCount", "INT"],
    ["listings", "requestId", "VARCHAR(36)"],
    ["alerts", "listingId", "VARCHAR(36)"],
    ["requests", "requestedCode", "VARCHAR(32)"],
  ]) {
    const fields = await sql(
      url
        ? "SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?"
        : "SELECT name FROM pragma_table_info(?)",
      table,
    );
    if (!fields.some((field) => field.name === column))
      await sql("ALTER TABLE " + table + " ADD COLUMN " + column + " " + type);
  }

  // Existing inboxes have no read history. Do not flag old messages as new.
  const alertFields = await sql(
    url
      ? "SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='alerts'"
      : "SELECT name FROM pragma_table_info('alerts')",
  );
  if (!alertFields.some((field) => field.name === "kind"))
    await sql("ALTER TABLE alerts ADD COLUMN kind VARCHAR(32)");
  if (!alertFields.some((field) => field.name === "readAt")) {
    await sql("ALTER TABLE alerts ADD COLUMN readAt BIGINT");
    await sql("UPDATE alerts SET readAt=createdAt");
    await sql(
      "UPDATE alerts SET kind='seller-approved', message=? WHERE TRIM(message)='Verification Verified'",
      "Your seller account has been approved. You can now upload and sell notes.",
    );
  }

  // Keep existing purchases and leave unknown historical details empty.
  const purchaseFields = await sql(
    url
      ? "SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='purchases'"
      : "SELECT name FROM pragma_table_info('purchases')",
  );
  for (const [column, length] of Object.entries({
    paymentMethod: 12,
    moduleCode: 32,
    buyerName: 100,
    sellerName: 100,
    resourceKind: 30,
  })) {
    if (!purchaseFields.some((field) => field.name === column))
      await sql(
        "ALTER TABLE purchases ADD COLUMN " +
          column +
          " VARCHAR(" +
          length +
          ")",
      );
  }
  async function insert(table, data, run = sql) {
    const id = crypto.randomUUID(),
      row = { id, createdAt: Date.now(), ...data };
    // Upgraded tables can still have a nullable column. Set every new account explicitly.
    if (table === "users") row.demoOpening = 0;
    await run(
      "INSERT INTO " +
        table +
        " (" +
        Object.keys(row).join(",") +
        ") VALUES (" +
        Object.keys(row)
          .map(() => "?")
          .join(",") +
        ")",
      ...Object.values(row),
    );
    return row.id;
  }
  // Synchronize the official ICT curriculum without changing existing module IDs.
  for (const [code, subject, year, semester] of require("./ictModules.json")) {
    const existing = await sql("SELECT id FROM modules WHERE code=?", code);
    if (existing.length) {
      await sql("UPDATE modules SET subject=?,faculty=?,year=?,semester=? WHERE id=?",
        subject, "Technological Studies", year, semester, existing[0].id);
    } else {
      await insert("modules", {code, subject, faculty: "Technological Studies", year, semester});
    }
  }
  return { sql, insert, close, transaction };
}
module.exports = database;
