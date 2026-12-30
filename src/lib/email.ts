import "server-only";
import nodemailer from "nodemailer";

function env(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** APP_URL when set, otherwise the project's production domain on Vercel. */
function appUrl() {
  const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return process.env.APP_URL || (vercelDomain ? `https://${vercelDomain}` : env("APP_URL"));
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendInvitationEmail(to: string, groupName: string, token: string) {
  const port = Number(process.env.SMTP_PORT ?? 465);
  const user = env("SMTP_USER");
  const url = new URL(`/invite/${token}`, appUrl()).toString();
  const group = escapeHtml(groupName);

  await nodemailer
    .createTransport({
      host: env("SMTP_HOST"), port, secure: port === 465, requireTLS: port !== 465,
      auth: { user, pass: env("SMTP_PASS") },
    })
    .sendMail({
      from: { name: "BoozeBattles", address: user },
      to,
      subject: `You're invited to ${groupName} on BoozeBattles`,
      text: `You're invited to join ${groupName} on BoozeBattles.\n\nJoin here: ${url}\n\nThis link is personal, works once and expires in 7 days.`,
      html: `<h2>You're invited to ${group}</h2>
<p>Join the battle on BoozeBattles.</p>
<p><a href="${url}" style="display:inline-block;padding:12px 24px;border-radius:16px;background:#ffc84a;color:#150c1c;font-weight:bold;text-decoration:none">Join ${group}</a></p>
<p style="color:#666;font-size:13px">This link is personal, works once and expires in 7 days.</p>`,
    });
}
