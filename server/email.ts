/**
 * Email delivery for an issued design pack.
 *
 * Sends the issued PDF pack to the customer via SMTP (nodemailer). Configure with:
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS  — SMTP credentials
 *   EMAIL_FROM       — from address (defaults to SMTP_USER)
 *   EMAIL_BCC        — optional copy address for record-keeping (e.g. the office inbox)
 *
 * If SMTP is not configured, sending is skipped and callers fall back to
 * notifying the owner for manual fulfilment — a payment must never be lost
 * because email is down.
 */
import nodemailer from "nodemailer";
import type { Design } from "../drizzle/schema";
import { CERTIFICATE, formatPrice, PRODUCT } from "./products";

export function isEmailConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransport() {
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export interface SendPackResult {
  sent: boolean;
  error?: string;
}

/**
 * Email an issued design pack PDF to the customer.
 * Returns { sent: false } (never throws) when SMTP is unconfigured or fails.
 *
 * Not called anywhere while issuance is held. It must only ever be given the
 * stored bytes of a document that issueRevision has issued, because the
 * message tells the customer the pack has been checked and approved.
 */
export async function sendDesignPackEmail(
  to: string,
  design: Design,
  pdf: Buffer
): Promise<SendPackResult> {
  if (!to) return { sent: false, error: "No customer email address" };
  if (!isEmailConfigured()) return { sent: false, error: "SMTP not configured" };

  const from = process.env.EMAIL_FROM || process.env.SMTP_USER!;
  const bcc = process.env.EMAIL_BCC || undefined;
  const filename = `${design.certificateRef}-Design-Pack.pdf`;

  const text = [
    `The design pack for ${design.certificateRef} is attached as a PDF.`,
    ``,
    `It has been checked and approved by the engineers named in it. It contains:`,
    `  • Design, check and approval record`,
    `  • Calculations`,
    `  • Drawings — platform cross-section and plan`,
    `  • Working platform risk assessment`,
    `  • Notes, limitations and inspection requirements`,
    ``,
    `Design reference: ${design.certificateRef}`,
    `Project: ${design.projectName || "—"}`,
    design.siteLocation ? `Site: ${design.siteLocation}` : ``,
    ``,
    `Please pass it to your Temporary Works Coordinator and keep it with the site temporary`,
    `works register. A Working Platform Certificate (FPS format) must be signed before plant`,
    `is accepted onto the platform.`,
    ``,
    `The same document can be downloaded at any time from the My Designs page.`,
    ``,
    `Any questions, reply to this email or call ${CERTIFICATE.phone}.`,
    ``,
    `${CERTIFICATE.designer}`,
    `${CERTIFICATE.title}`,
    `${CERTIFICATE.company}`,
    `${CERTIFICATE.email} | ${CERTIFICATE.phone}`,
  ]
    .filter(line => line !== undefined)
    .join("\n");

  try {
    await getTransport().sendMail({
      from: { name: "BRE470 Piling Mat Designer", address: from },
      to,
      bcc,
      replyTo: CERTIFICATE.email,
      subject: `Your BRE470 design pack — ${design.certificateRef}`,
      text,
      attachments: [{ filename, content: pdf, contentType: "application/pdf" }],
    });
    return { sent: true };
  } catch (err: any) {
    console.error("[Email] Failed to send design pack:", err?.message || err);
    return { sent: false, error: err?.message || String(err) };
  }
}
