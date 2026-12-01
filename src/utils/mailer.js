import nodemailer from 'nodemailer';
import env from '../config/env.js';

export function isSmtpConfigured() {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

export async function sendOtpEmail({ to, otp }) {
  if (!isSmtpConfigured()) {
    if (env.nodeEnv === 'development') {
      console.log(`[DEV OTP] Email: ${to} | OTP: ${otp} (Configure SMTP_USER & SMTP_PASS in .env to send real emails)`);
      return { delivered: false, mode: 'console' };
    }
    throw new Error('SMTP email service is not configured.');
  }

  const transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });

  await transporter.sendMail({
    from: env.smtp.from,
    to,
    subject: 'Aekta Playwood - Your Login OTP',
    text: `Your Aekta Playwood login OTP is: ${otp}\n\nThis code is valid for 10 minutes. Do not share it with anyone.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 460px; margin: 0 auto; padding: 20px; border: 1px solid #e6ddd3; border-radius: 10px;">
        <h2 style="color: #8b5a2b; margin-top: 0;">Aekta Playwood</h2>
        <p style="color: #231b15;">Use the following OTP to sign in to your account:</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #231b15; background: #faf7f2; padding: 14px 18px; border-radius: 8px; text-align: center; margin: 16px 0;">
          ${otp}
        </div>
        <p style="color: #6e6257; font-size: 13px;">This OTP expires in 10 minutes.</p>
      </div>
    `,
  });

  return { delivered: true, mode: 'smtp' };
}

