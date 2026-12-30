const { createHash } = require("node:crypto");
const { spawn } = require("node:child_process");
const prepare = require("./windowsReader");

const compact = (value) =>
  String(value || "")
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
const fingerprint = (value) => createHash("sha256").update(value).digest("hex");
function inspectText(text, member) {
  if (typeof text !== "string") return { status: "unavailable" };
  const flat = compact(text);
  const number = compact(member.registration);
  const name = compact(member.fullName || member.name);
  const institution = flat.includes("UNIVERSITYOFVAVUNIYA");
  const student =
    /STUDENT|UNDERGRADUATE|IDENTITYCARD|REGISTRATIONNO|REGNO/.test(flat);
  const registration = !!number && flat.includes(number);
  const fullName = !!name && flat.includes(name);
  const status = !flat
    ? "unreadable"
    : institution && student && registration && fullName
      ? "consistent"
      : "check";
  return { status, institution, student, registration, fullName };
}

// An unavailable recognizer must never count as evidence of authenticity.
async function readText(buffer, type) {
  if (process.platform !== "win32") return Promise.resolve(null);
  let program;
  try {
    program = await prepare();
  } catch {
    return null;
  }
  return new Promise((resolve) => {
    const proc = spawn(
      program,
      [type === "application/pdf" ? "pdf" : "image"],
      { windowsHide: true, stdio: ["pipe", "pipe", "ignore"], timeout: 15000 },
    );
    let text = "";
    proc.stdout.setEncoding("utf8");
    proc.stdout.on("data", (part) => {
      if (text.length < 24000) text += part;
    });
    proc.on("error", () => resolve(null));
    proc.stdin.on("error", () => resolve(null));
    proc.on("close", (code) => resolve(code === 0 ? text : null));
    proc.stdin.end(buffer);
  });
}
// Optional private reference supplied by the institution. No names or numbers
// from this list are sent to the browser. Fail closed when configured.
async function checkRegister(filename, member) {
  if (!filename) return "manual";
  try {
    const rows = Array.isArray(filename) ? filename : JSON.parse(
      (await require("node:fs/promises").readFile(filename, "utf8")).replace(
        /^\uFEFF/,
        "",
      ),
    );
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      !rows.every(
        (row) =>
          typeof row?.registration === "string" &&
          typeof row?.fullName === "string" &&
          compact(row.registration) &&
          compact(row.fullName),
      )
    )
      return "unavailable";
    const found = rows.filter(
      (row) => compact(row.registration) === compact(member.registration),
    );
    if (!found.length) return "missing";
    if (found.length > 1) return "ambiguous";
    return compact(found[0].fullName) ===
      compact(member.fullName || member.name)
      ? "matched"
      : "mismatch";
  } catch {
    return "unavailable";
  }
}
function registerAccepted(status) {
  return status === "manual" || status === "matched";
}
module.exports = {
  compact,
  fingerprint,
  inspectText,
  readText,
  checkRegister,
  registerAccepted,
};
