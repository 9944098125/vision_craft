import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';

let cachedTransporter = null;

function isSmtpConfigured() {
  return Boolean(
    env.EMAIL_PROVIDER_ENABLED &&
    env.EMAIL_PROVIDER === 'smtp' &&
    env.SMTP_HOST &&
    env.SMTP_USER &&
    env.SMTP_PASS
  );
}

function isBrevoConfigured() {
  return Boolean(
    env.EMAIL_PROVIDER_ENABLED &&
    env.EMAIL_PROVIDER === 'brevo' &&
    env.BREVO_API_KEY &&
    (env.EMAIL_FROM || env.SMTP_USER)
  );
}

function isEmailProviderConfigured() {
  return isBrevoConfigured() || isSmtpConfigured();
}

export function parseEmailSender(rawFrom) {
  const value = String(rawFrom || '').trim();
  const match = value.match(/^(.+?)\s*<([^<>]+)>$/);
  if (match) {
    return { name: match[1].trim().replace(/^["']|["']$/g, ''), email: match[2].trim() };
  }
  return { name: 'VisionCraft', email: value };
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      connectionTimeout: 5000,
      greetingTimeout: 4000,
      socketTimeout: 6000,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS.replace(/\s+/g, ''),
      },
    });
  }
  return cachedTransporter;
}

function buildEmailHtml({ heading, body, ctaLabel, ctaUrl, footer }) {
  return `
  <div style="font-family:Poppins,Arial,sans-serif;background:#f7f5f0;padding:32px 16px;color:#1c1917;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e6e1d9;border-radius:16px;padding:32px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#9a5b32;">VisionCraft</p>
      <h1 style="margin:0 0 12px;font-size:24px;font-weight:800;line-height:1.2;color:#1c1917;">${heading}</h1>
      <p style="margin:0 0 24px;font-size:14px;font-weight:400;line-height:1.6;color:#44403c;">${body}</p>
      <a href="${ctaUrl}" style="display:inline-block;background:#1c1917;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:10px;">${ctaLabel}</a>
      <p style="margin:24px 0 0;font-size:12px;font-weight:400;line-height:1.5;color:#67605a;">${footer}</p>
    </div>
  </div>`;
}

async function sendViaBrevo({ from, to, subject, text, html, fetchImpl = globalThis.fetch }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: parseEmailSender(from),
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const error = new Error(
        `Brevo API returned HTTP ${response.status}${errText ? `: ${errText.slice(0, 200)}` : ''}`
      );
      error.code = `BREVO_HTTP_${response.status}`;
      throw error;
    }

    const data = await response.json().catch(() => ({}));
    return { messageId: data?.messageId || null };
  } finally {
    clearTimeout(timer);
  }
}

async function deliverEmail({ to, subject, text, html, devToken }) {
  if (env.isTest || !isEmailProviderConfigured()) {
    return {
      delivered: false,
      reason: 'not_configured',
      ...(env.isDevelopment && !env.isProduction && devToken ? { devToken } : {}),
    };
  }

  const from = env.EMAIL_FROM || `VisionCraft <${env.SMTP_USER}>`;

  if (isBrevoConfigured()) {
    try {
      const info = await sendViaBrevo({ from, to, subject, text, html });
      logger.info('Email sent successfully via Brevo', {
        to,
        subject,
        messageId: info.messageId,
      });
      return { delivered: true };
    } catch (error) {
      const isTimeout =
        error?.name === 'AbortError' || /timeout|timed out/i.test(error?.message || '');
      logger.error('Failed to send email via Brevo', {
        to,
        subject,
        code: error?.code || (isTimeout ? 'ETIMEDOUT' : 'BREVO_ERROR'),
        message: error.message,
      });
      return {
        delivered: false,
        reason: isTimeout ? 'email_timeout' : 'email_error',
        ...(env.isDevelopment && !env.isProduction && devToken ? { devToken } : {}),
      };
    }
  }

  const transporter = getTransporter();

  try {
    const info = await Promise.race([
      transporter.sendMail({ from, to, subject, text, html }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('SMTP connection timed out')), 8000)
      ),
    ]);
    logger.info('Email sent successfully', { to, subject, messageId: info.messageId });
    return { delivered: true };
  } catch (error) {
    const isTimeout = /timeout|timed out|ETIMEDOUT/i.test(error?.message || '');
    logger.error('Failed to send email via SMTP', {
      to,
      subject,
      code: error?.code || (isTimeout ? 'ETIMEDOUT' : 'SMTP_ERROR'),
      message: error.message,
    });
    return {
      delivered: false,
      reason: isTimeout ? 'smtp_timeout' : 'smtp_error',
      ...(env.isDevelopment && !env.isProduction && devToken ? { devToken } : {}),
    };
  }
}

export function getEmailProviderStatus() {
  return {
    enabled: env.EMAIL_PROVIDER_ENABLED,
    provider: env.EMAIL_PROVIDER,
    configured: isEmailProviderConfigured(),
  };
}

function buildClientLink(pathname, token) {
  const baseUrl = (env.CLIENT_URL || '').replace(/\/+$/, '');
  return `${baseUrl}${pathname}?token=${encodeURIComponent(token)}`;
}

export async function sendPasswordResetEmail({ to, resetToken }) {
  const resetUrl = buildClientLink('/reset-password', resetToken);
  return deliverEmail({
    to,
    subject: 'Reset your VisionCraft password',
    text: `Reset your VisionCraft password using this link (expires in ${env.PASSWORD_RESET_EXPIRES_MINUTES} minutes): ${resetUrl}`,
    html: buildEmailHtml({
      heading: 'Reset your password',
      body: `Click the button below to choose a new password for your VisionCraft account. This link expires in ${env.PASSWORD_RESET_EXPIRES_MINUTES} minutes.`,
      ctaLabel: 'Reset password',
      ctaUrl: resetUrl,
      footer: 'If you did not request a password reset, you can safely ignore this email.',
    }),
    devToken: resetToken,
  });
}

export async function sendVerificationEmail({ to, verificationToken }) {
  const verifyUrl = buildClientLink('/verify-email', verificationToken);
  return deliverEmail({
    to,
    subject: 'Verify your VisionCraft email address',
    text: `Verify your VisionCraft email address using this link (expires in ${env.EMAIL_VERIFICATION_EXPIRES_HOURS} hours): ${verifyUrl}`,
    html: buildEmailHtml({
      heading: 'Verify your email',
      body: `Welcome to VisionCraft! Confirm your email address to keep your account secure. This link expires in ${env.EMAIL_VERIFICATION_EXPIRES_HOURS} hours.`,
      ctaLabel: 'Verify email',
      ctaUrl: verifyUrl,
      footer: 'If you did not create a VisionCraft account, you can safely ignore this email.',
    }),
    devToken: verificationToken,
  });
}

export async function verifySmtpConnection() {
  const transporter = getTransporter();
  if (!transporter) {
    return { configured: false, verified: false };
  }
  await transporter.verify();
  return { configured: true, verified: true };
}
