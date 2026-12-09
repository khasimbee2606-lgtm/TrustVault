import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let customTransportOverride = null;

export function setMailTransportForTest(transport) {
  customTransportOverride = transport;
}

export function isSmtpConfigured() {
  return Boolean(customTransportOverride || (env.SMTP_HOST && env.SMTP_HOST.trim()));
}

function getTransporter() {
  if (customTransportOverride) {
    return customTransportOverride;
  }
  if (!env.SMTP_HOST || !env.SMTP_HOST.trim()) {
    return null;
  }

  return nodemailer.createTransport({
    host: env.SMTP_HOST.trim(),
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER
      ? {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        }
      : undefined,
  });
}

/**
 * Sends a secure invitation email if SMTP is configured.
 * Never grants anonymous access — instructs recipient to register or log in with the invited email.
 */
export async function sendInvitationEmail({
  toEmail,
  inviterName,
  inviterEmail,
  documentName,
  permission,
  inviteUrl,
}) {
  const transporter = getTransporter();
  if (!transporter) {
    return {
      sent: false,
      configured: false,
      reason: 'SMTP not configured; share the secure invitation link directly.',
    };
  }

  const subject = `${inviterName} invited you to "${documentName}" on TrustVault`;
  const accessSummary =
    permission === 'DOWNLOAD'
      ? 'preview and download this file'
      : 'preview this file online (view-only)';

  const text = [
    `Hello,`,
    ``,
    `${inviterName} (${inviterEmail}) shared "${documentName}" with you on TrustVault and granted ${permission} permission (${accessSummary}).`,
    ``,
    `How to access this file:`,
    `1. Open your secure invitation link: ${inviteUrl}`,
    `2. Register or sign in using this exact email address (${toEmail}).`,
    `3. Once authenticated, the shared file will appear automatically in your "Shared With Me" page.`,
    ``,
    `For your security, anonymous access is never permitted and the invitation link only activates for ${toEmail}.`,
  ].join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; background:#FFF4B8; padding:24px; color:#292524;">
      <div style="max-width:560px; margin:0 auto; background:#FFFDF2; border:1px solid #FDE68A; border-radius:16px; padding:28px;">
        <h2 style="margin:0 0 12px; color:#A16207;">TrustVault File Invitation</h2>
        <p style="margin:0 0 14px; line-height:1.5;">
          <strong>${inviterName}</strong> (${inviterEmail}) shared <strong>${documentName}</strong> with you and granted <strong>${permission}</strong> access (${accessSummary}).
        </p>
        <p style="margin:0 0 18px; line-height:1.5;">
          To accept this invitation, register or sign in using your invited email address (<strong>${toEmail}</strong>):
        </p>
        <p style="margin:0 0 20px;">
          <a href="${inviteUrl}" style="display:inline-block; background:#EAB308; color:#292524; font-weight:700; text-decoration:none; padding:12px 20px; border-radius:10px;">
            Open Secure Invitation
          </a>
        </p>
        <p style="margin:0; font-size:12px; color:#57534E;">
          Security notice: Authentication with <strong>${toEmail}</strong> is required before viewing or downloading this file.
        </p>
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: env.SMTP_FROM,
      to: toEmail,
      subject,
      text,
      html,
    });
    return {
      sent: true,
      configured: true,
      messageId: info.messageId || null,
    };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      reason: err.message || 'SMTP delivery failed',
    };
  }
}
