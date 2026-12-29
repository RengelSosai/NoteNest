const faculties = require("../database/faculties.json");

module.exports = function profiles({ one, sql, insert, check }) {
  async function ensure(id) {
    if (!(await one("SELECT id FROM profiles WHERE id=?", id)))
      await insert("profiles", { id });
  }

  async function get(user) {
    const row = await one("SELECT * FROM profiles WHERE id=?", user.id);
    const details = {
      fullName: row?.fullName || user.name,
      phone: row?.phone || "",
    };
    if (user.role === "Admin") return details;
    const counts = await one(
      `SELECT
        (SELECT COUNT(*) FROM purchases WHERE buyer=? AND amount>0) AS purchased,
        (SELECT COUNT(*) FROM listings WHERE owner=? AND status<>'Deleted') AS uploaded,
        (SELECT COUNT(*) FROM bookmarks b JOIN listings l ON b.listing=l.id
         JOIN users u ON l.owner=u.id
         WHERE b.buyer=? AND l.status='Published' AND u.active=1) AS saved`,
      user.id,
      user.id,
      user.id,
    );
    return {
      ...details,
      faculty: row?.faculty || "",
      programme: row?.programme || "",
      academicYear: row?.academicYear || "",
      matchAlerts: row?.matchAlerts !== 0,
      saleAlerts: row?.saleAlerts !== 0,
      counts,
    };
  }

  async function update(user, body) {
    function field(key, max, fallback = "") {
      const value = body[key] ?? fallback;
      check(
        typeof value === "string" && value.trim().length <= max,
        "Check the " + key + " field.",
        400,
      );
      return value.trim();
    }
    const existing = await one("SELECT * FROM profiles WHERE id=?", user.id);
    const name = field("name", 100, user.name);
    const fullName = field("fullName", 100, existing?.fullName || user.name);
    const phone = field("phone", 30, existing?.phone || "");
    check(name && fullName, "Enter your name and display name.", 400);
    check(
      !phone ||
        (/^\+?[\d ()-]+$/.test(phone) &&
          /^\d{7,15}$/.test(phone.replace(/\D/g, ""))),
      "Enter a phone number with 7 to 15 digits.",
      400,
    );
    const member = user.role !== "Admin";
    const faculty = field("faculty", 100, existing?.faculty || "");
    const programme = field("programme", 150, existing?.programme || "");
    const year = String(body.academicYear ?? existing?.academicYear ?? "");
    const registration = field("registration", 90, user.registration || "");
    check(member || !(faculty || programme || year || registration));
    check(
      !faculty || faculties.includes(faculty),
      "Choose a listed faculty.",
      400,
    );
    check(
      !year || /^[1-4]$/.test(year),
      "Select an academic year from 1 to 4.",
      400,
    );
    check(
      !["Pending", "Verified"].includes(user.verification) ||
        registration === user.registration,
      "Registration is locked during and after verification.",
      409,
    );
    await ensure(user.id);
    await sql(
      "UPDATE profiles SET fullName=?,phone=?,faculty=?,programme=?,academicYear=? WHERE id=?",
      fullName,
      phone,
      faculty,
      programme,
      year ? Number(year) : null,
      user.id,
    );
    // Keep a reviewed number even if an old edit form is submitted.
    await sql(
      `UPDATE users SET name=?,registration=CASE WHEN verification IN ('Unverified','Rejected')
       THEN ? ELSE registration END WHERE id=?`,
      name,
      registration || null,
      user.id,
    );
  }

  async function preferences(user, body) {
    check(user.role !== "Admin");
    check(
      typeof body.matchAlerts === "boolean" &&
        typeof body.saleAlerts === "boolean",
      "Choose your notification preferences.",
      400,
    );
    await ensure(user.id);
    await sql(
      "UPDATE profiles SET matchAlerts=?,saleAlerts=? WHERE id=?",
      Number(body.matchAlerts),
      Number(body.saleAlerts),
      user.id,
    );
  }

  return { get, update, preferences };
};
