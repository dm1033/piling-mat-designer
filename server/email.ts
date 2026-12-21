import { receiptTerms } from "../shared/terms";
import nodemailer from "nodemailer";
import { z } from "zod";
import {
  GROUND_NOTICE,
  PLATFORM_NOTICE,
  PROCEDURE_NOTICE,
  REVIEW_NOTICE,
} from "@shared/review";
import type { Design, MailKind } from "../drizzle/schema";
import { publicOrigin } from "./_core/origin";
import { CERTIFICATE, formatPrice } from "./products";
import { packForDelivery } from "./review/archive";
import { assertIssued } from "./review/integrity";

export function isEmailConfigured() {
  return !!(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    (process.env.EMAIL_FROM || process.env.SMTP_USER) &&
    process.env.OWNER_EMAIL
  );
}

export function messageFor(row: Design, kind: MailKind, note?: string | null) {
  const status = publicOrigin() + "/status";
  const admin = publicOrigin() + "/admin/designs/" + row.id;
  const subject = {
    received: "Submission received, under review",
    owner: "New paid engineering review",
    question: "Information needed for your review",
    reply: "Customer replied to your question",
    issued: "Your issued working platform design pack",
    refunded: "Review closed and payment refunded",
  }[kind];
  const details = {
    received:
      "We received your inputs and payment of " +
      formatPrice(row.amountPence) +
      ". Your submission is under review. No pack has been issued.\n\n" +
      REVIEW_NOTICE,
    owner:
      "A payment of " +
      formatPrice(row.amountPence) +
      " has been confirmed. Open the review queue to check this submission.",
    question:
      "Your reviewer needs more information before continuing.\n\n" +
      note +
      "\n\nUse the status page to reply.",
    reply:
      "The customer has supplied additional information. Read their reply in the review queue.",
    issued:
      "Your engineer-reviewed PDF is attached. Keep this revision with the project temporary works register.\n\nRevision " +
      row.revision +
      " · Reviewer " +
      row.reviewerName,
    refunded:
      "We could not issue a pack for this submission.\n\nReason for rejection\n" +
      note +
      "\n\nStripe has confirmed a refund of " +
      formatPrice(row.amountPence) +
      " to the original payment method. Your bank may take time to display it.",
  }[kind];
  if (kind === "issued") assertIssued(row);
  const owner = kind === "owner" || kind === "reply";
  const test = row.sandbox ? "[TEST] " : "";
  return {
    to: z
      .string()
      .email()
      .parse(owner ? process.env.OWNER_EMAIL : row.customerEmail),
    subject: test + subject + " — " + row.certificateRef,
    text: [
      test + subject,
      "Reference " + row.certificateRef,
      details,
      ...((kind === "received" || kind === "owner") && row.reviewNotBefore
        ? [
            "Review may start from " +
              row.reviewNotBefore.toLocaleDateString("en-GB", {
                timeZone: "Europe/London",
              }) +
              " after the consumer cancellation period.",
          ]
        : []),
      owner
        ? admin
        : "Check your submission with this reference and your checkout email at " +
          status,
      GROUND_NOTICE,
      PROCEDURE_NOTICE,
      PLATFORM_NOTICE,
      CERTIFICATE.company,
      CERTIFICATE.email,
      ...(kind === "received" && row.termsVersion && row.startChoice
        ? [receiptTerms(row.termsVersion, row.startChoice)]
        : []),
    ].join("\n\n"),
  };
}

export async function sendReviewEmail(
  row: Design,
  kind: MailKind,
  version: number,
  note?: string | null
) {
  if (!isEmailConfigured()) throw new Error("Email unavailable");
  const message = messageFor(row, kind, note);
  const transport = smtpTransport();
  const attachments =
    kind === "issued"
      ? [
          {
            filename: row.certificateRef + "-" + row.revision + ".pdf",
            content: await packForDelivery(row),
            contentType: "application/pdf",
          },
        ]
      : [];
  const info = await transport.sendMail({
    ...message,
    attachments,
    from: {
      name: CERTIFICATE.company,
      address: process.env.EMAIL_FROM || process.env.SMTP_USER!,
    },
    bcc: (kind === "issued" && process.env.EMAIL_BCC) || undefined,
    replyTo: CERTIFICATE.email,
    messageId:
      "<" +
      row.certificateRef +
      "." +
      version +
      "." +
      kind +
      "@" +
      new URL(publicOrigin()).hostname +
      ">",
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  if (
    !info.accepted.some(
      address => String(address).toLowerCase() === message.to.toLowerCase()
    )
  )
    throw new Error("Recipient not accepted");
}

function smtpTransport() {
  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  });
}

export async function notifyByEmail(title: string, content: string) {
  if (!isEmailConfigured()) return false;
  const to = z.string().email().parse(process.env.OWNER_EMAIL);
  const info = await smtpTransport().sendMail({
    to,
    subject: title,
    text: content,
    from: {
      name: CERTIFICATE.company,
      address: process.env.EMAIL_FROM || process.env.SMTP_USER!,
    },
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return !!info.accepted.length;
}
