import nodemailer from "nodemailer";

const appUrl = () => process.env.APP_URL || "http://localhost:3000";

let transport = null;
function getTransport() {
  if (!process.env.SMTP_HOST) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

/* Sends through SMTP when configured; otherwise logs the email so development works without a mail account. */
export async function sendMail({ to, subject, html }) {
  const t = getTransport();
  if (!t) {
    console.log(`\n[mail:dev] To: ${to}\nSubject: ${subject}\n${html.replace(/<a href="([^"]+)"[^>]*>/g, " $1 ").replace(/<[^>]+>/g, " ")}\n`);
    return;
  }
  try {
    await t.sendMail({ from: process.env.MAIL_FROM || "GIC <no-reply@geoporteconnect.com>", to, subject, html });
  } catch (e) {
    // The account or booking is already saved, so a mail outage must not fail the request.
    console.error("[mail] send failed:", e.message);
  }
}

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const wrap = (title, body) =>
  `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0b1f3a">
    <div style="background:#0b2a4a;color:#fff;padding:16px 20px;font-weight:700">Geoporte International Connect</div>
    <div style="padding:20px;border:1px solid #d9e0ea"><h2 style="margin-top:0">${title}</h2>${body}</div></div>`;

export const mails = {
  verify: (name, token) => ({
    subject: "Verify your GIC email",
    html: wrap(`Welcome, ${esc(name)}`, `<p>Please confirm your email to activate your account.</p>
      <p><a href="${appUrl()}/verify?token=${token}" style="background:#d8a85a;color:#1a1406;padding:10px 16px;text-decoration:none;border-radius:6px">Verify email</a></p>`),
  }),
  reset: (name, token) => ({
    subject: "Reset your GIC password",
    html: wrap(`Hi ${esc(name)}`, `<p>Use the link below to set a new password. It expires in 1 hour.</p>
      <p><a href="${appUrl()}/reset?token=${token}">Reset password</a></p><p>If you did not ask for this, ignore this email.</p>`),
  }),
  invite: (name, token) => ({
    subject: "Your GIC consultant account",
    html: wrap(`Welcome, ${esc(name)}`, `<p>GIC has created a consultant account for you. Set your password with the link below. It expires in 7 days.</p>
      <p><a href="${appUrl()}/reset?token=${token}" style="background:#d8a85a;color:#1a1406;padding:10px 16px;text-decoration:none;border-radius:6px">Set password</a></p>
      <p>After you log in, complete your profile and add your availability so candidates can book you.</p>`),
  }),
  /* Any notification that also goes out by email. */
  notice: (name, title, body, link) => ({
    subject: title,
    html: wrap(esc(title), `<p>Hi ${esc(name)},</p><p>${esc(body)}</p>
      ${link ? `<p><a href="${appUrl()}${link}" style="background:#d8a85a;color:#1a1406;padding:10px 16px;text-decoration:none;border-radius:6px">Open in the GIC portal</a></p>` : ""}`),
  }),
};
