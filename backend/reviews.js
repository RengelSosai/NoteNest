const crypto = require("node:crypto");

// The private name, registration number and file must still match what the
// reviewer saw. Session records contain no copies of the ID or profile fields.
function identityVersion(user) {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify([
        user.identityKey,
        user.fullName || user.name,
        user.registration,
      ]),
    )
    .digest("hex");
}

function wasReviewed(req, subject, version) {
  const record = req.session.reviews.get(subject);
  return Boolean(version && record?.confirmed && record.version === version);
}

// Only a completed document response counts as opening the document. A ticket,
// a HEAD request or a failed read cannot be used as confirmation.
function serveReview(req, res, subject, version, data) {
  if (req.method === "GET") {
    const reviews = req.session.reviews;
    const receipt = crypto.randomUUID();
    res.set("X-NoteNest-Review", receipt);
    res.once("finish", () => {
      if (res.statusCode === 200)
        reviews.set(subject, {
          version,
          receipt,
          confirmed: wasReviewed(req, subject, version),
        });
    });
  }
  res.send(data);
}

module.exports = { identityVersion, wasReviewed, serveReview };
