const { createTransport } = require("nodemailer");
const { emailIssue, canonicalEmail } = require("../shared/accountValidation");

function mailTransport(env) {
  const port = Number(env.SMTP_PORT || 465);
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD ||
      emailIssue(env.SMTP_FROM) || ![465,587].includes(port)) return null;
  return createTransport({
    host:env.SMTP_HOST, port, secure:port === 465, requireTLS:true,
    auth:{user:env.SMTP_USER, pass:env.SMTP_PASSWORD},
    tls:{minVersion:"TLSv1.2",rejectUnauthorized:true},
    disableFileAccess:true, disableUrlAccess:true,
    connectionTimeout:10000, greetingTimeout:10000, socketTimeout:20000,
  });
}

function mailer(env) {
  if (env.BREVO_API_KEY && env.BREVO_FROM && !emailIssue(env.BREVO_FROM)) {
    return async (email, subject, textContent) => {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ sender: {name: "NoteNest", email: env.BREVO_FROM},
          to: [{email}], subject, textContent }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw Error("Delivery failed");
    };
  }
  const transport = mailTransport(env);
  if (!transport) return null;
  return (email, subject, text) => transport.sendMail({
    from: { name: "NoteNest", address: canonicalEmail(env.SMTP_FROM) },
    to: {address:email}, subject, text,
  });
}

module.exports = { mailTransport, mailer };
