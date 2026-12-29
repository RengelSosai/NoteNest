// Keep the browser and API rules identical. Never rewrite a mailbox on submit.
function canonicalEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function emailIssue(value) {
  const email = canonicalEmail(value);
  if (!email) return "Enter your email address.";
  if (email.endsWith("@gamil.com")) return "Gmail addresses end in @gmail.com.";
  const [local, domain, extra] = email.split("@");
  const invalid = "Enter a valid email address, such as name@gmail.com.";
  if (
    email.length > 190 ||
    !local ||
    local.length > 64 ||
    !domain ||
    extra !== undefined ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..") ||
    /[^a-z0-9.!#$%&'*+/=?^_\x60{|}~-]/i.test(local)
  )
    return invalid;
  const labels = domain.split(".");
  if (
    labels.length < 2 ||
    labels.some(
      (part) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part),
    ) ||
    !/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(labels.at(-1))
  )
    return invalid;
  return "";
}

const passwordHint =
  "Use 8–128 characters. Under 12 characters, include a letter and a number.";

function passwordIssue(value, isNew = false, email = "") {
  if (typeof value !== "string" || value.length < 8 || value.length > 128)
    return "Enter a password with 8–128 characters.";
  // Sign-in must continue to work with passwords set before these rules.
  if (!isNew) return "";
  const text = value.trim();
  if (text.length < 8)
    return "Use at least 8 characters without counting spaces at either end.";
  if (text.toLowerCase() === canonicalEmail(email))
    return "Choose a password different from your email address.";
  if (
    /^(.)\1+$/u.test(text) ||
    /^(?:password|qwerty|12345678|abcdefgh|letmein)[\d!@#$]*$/i.test(text)
  )
    return "Choose a less predictable password.";
  if (text.length < 12 && (!/\p{L}/u.test(text) || !/\p{N}/u.test(text)))
    return passwordHint;
  return "";
}

module.exports = {
  canonicalEmail,
  emailIssue,
  passwordIssue,
  passwordHint,
};
