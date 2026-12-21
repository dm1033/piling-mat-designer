import { useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { REVIEW_NOTICE, statusLabel } from "@shared/review";

const inputClass =
  "mt-2 block w-full rounded border border-slate-500 bg-white px-3 py-3 text-lg font-normal";
const button =
  "flex w-full justify-center items-center gap-2 rounded bg-[#0B192C] text-white py-3 px-4 text-lg font-bold disabled:opacity-60";
export default function Status() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const lookup = trpc.review.status.useMutation();
  const reply = trpc.review.reply.useMutation();
  const found = reply.data || lookup.data;
  function clear() {
    lookup.reset();
    reply.reset();
    setNote("");
  }
  return (
    <div className="min-h-[55vh] px-5 py-8 bg-slate-100 text-[#0B192C]">
      <div className="mx-auto max-w-xl space-y-6">
        <h1 className="text-3xl sm:text-4xl font-bold">
          Check your review status
        </h1>
        <p>
          Use the reference from your receipt and the email you entered at
          checkout. No account is needed.
        </p>
        <p className="text-sm">
          Keep both details private. Read the{" "}
          <Link href="/privacy" className="underline">
            privacy policy
          </Link>
          .
        </p>
        <form
          className="space-y-5 border rounded-lg p-5 sm:p-7 bg-white"
          onSubmit={e => {
            e.preventDefault();
            clear();
            lookup.mutate({ reference, email });
          }}
        >
          <label className="block font-semibold">
            Design reference
            <input
              required
              className={inputClass + " font-mono text-base"}
              maxLength={64}
              spellCheck={false}
              autoComplete="off"
              value={reference}
              onChange={e => {
                clear();
                setReference(e.target.value);
              }}
            />
          </label>
          <label className="block font-semibold">
            Checkout email
            <input
              type="email"
              autoComplete="email"
              maxLength={320}
              className={inputClass}
              required
              value={email}
              onChange={e => {
                clear();
                setEmail(e.target.value);
              }}
            />
          </label>
          <button
            className={button}
            disabled={lookup.isPending || reply.isPending}
          >
            Check status <ArrowRight size={18} aria-hidden />
          </button>
          {lookup.isError && (
            <p role="alert" className="text-red-800">
              {lookup.error.message}
            </p>
          )}
        </form>
        {found && (
          <section
            className="rounded-lg p-6 bg-white border-l-4 border-[#0B192C] space-y-4"
            aria-live="polite"
          >
            <h2 className="font-bold text-2xl">
              {found.sandbox && "Test · "}
              {statusLabel(found.state, found.payment)}
            </h2>
            <p className="font-mono break-all text-xs">{found.reference}</p>
            {found.state === "PAID_AWAITING_REVIEW" &&
              found.reviewNotBefore && (
                <p>
                  You chose to wait for the cancellation period to end. Review
                  can start from{" "}
                  {found.reviewNotBefore.toLocaleDateString("en-GB", {
                    timeZone: "Europe/London",
                  })}
                  .
                </p>
              )}
            {reply.isSuccess && (
              <p>Thank you. Your reply is in the reviewer’s queue.</p>
            )}
            {found.question && (
              <form
                className="space-y-4"
                onSubmit={e => {
                  e.preventDefault();
                  reply.mutate({
                    reference,
                    email,
                    note,
                    version: found.version,
                  });
                }}
              >
                <blockquote className="whitespace-pre-wrap break-words">
                  {found.question}
                </blockquote>
                <label className="block font-semibold">
                  Your reply
                  <textarea
                    className={inputClass}
                    required
                    rows={4}
                    maxLength={3000}
                    value={note}
                    onChange={e => setNote(e.target.value)}
                  />
                </label>
                <button className={button} disabled={reply.isPending}>
                  <Mail size={18} aria-hidden /> Send reply
                </button>
                {reply.isError && (
                  <p role="alert" className="text-red-800">
                    {reply.error.message}
                  </p>
                )}
              </form>
            )}
            {found.reason && (
              <p className="break-words">
                Reason for rejection — {found.reason}
              </p>
            )}
            {found.revision && (
              <p>
                Revision {found.revision}.{" "}
                {found.delivery === "sent"
                  ? "The PDF was sent to your checkout email."
                  : "Email delivery is pending. Please contact the team if it doesn’t arrive."}
              </p>
            )}
          </section>
        )}
        <p className="text-slate-700">{REVIEW_NOTICE}</p>
        <Link className="underline inline-block py-3" href="/calculator">
          Return to the calculator
        </Link>
      </div>
    </div>
  );
}
