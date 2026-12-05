import { Resend } from "resend";

function getResend() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is missing");
  return new Resend(apiKey);
}

function getSender() {
  const sender = process.env.EMAIL_FROM;
  if (!sender) throw new Error("EMAIL_FROM is missing");
  return sender;
}

export async function sendPasswordResetEmail(email: string, url: string) {
  await getResend().emails.send({
    from: getSender(),
    to: email,
    subject: "Reset your Floral Artistry password",
    html: `<p>We received a request to reset your Floral Artistry password.</p><p><a href="${url}">Reset your password</a></p><p>This link expires in one hour and can only be used once.</p>`,
  });
}

export async function sendEmailChangeVerification(email: string, url: string) {
  await getResend().emails.send({
    from: getSender(),
    to: email,
    subject: "Verify your Floral Artistry email address",
    html: `<p>Confirm this email address for your Floral Artistry account.</p><p><a href="${url}">Verify email address</a></p><p>This link expires in one hour and can only be used once.</p>`,
  });
}
