import { emptyPack, packFields } from "@shared/project-pack";
import { startLabels, TERMS_VERSION } from "@shared/terms";
import { useState } from "react";
import { Link, useParams } from "wouter";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { PRELIMINARY, statusLabel } from "@shared/review";
import AuditTrail from "@/components/AuditTrail";
import type { DesignResult } from "@/lib/bre470-calc";
import { toast } from "sonner";

const panel = "bg-white rounded-lg border p-5 space-y-4 min-w-0";
const button =
  "px-4 py-3 font-semibold rounded text-white bg-[#0B192C] hover:bg-slate-700 disabled:opacity-50";
const date = (value: Date | null) =>
  value
    ? new Date(value).toLocaleString("en-GB", { timeZone: "Europe/London" })
    : "";
const inputLabels: Record<string, string> = {
  slopePercent: "Maximum slope (%)",
  unusualLoading: "Unusual loading",
  W: "Track width (m)",
  L1: "Length 1 (m)",
  L2: "Length 2 (m)",
  q1k: "Pressure 1 (kPa)",
  q2k: "Pressure 2 (kPa)",
  subgradeType: "Subgrade",
  cu: "Strength cu (kPa)",
  phiSubgrade: "Ground φ′ (°)",
  gammaSubgrade: "Ground γ (kN/m³)",
  waterTableNear: "High water table",
  phiPlatform: "Platform φ′ (°)",
  gammaPlatform: "Platform γ (kN/m³)",
  useReinforcement: "Reinforced",
  Tult: "Tult (kN/m)",
};
const labels: Record<string, string> = {
  payment: "Payment received",
  begin: "Review started",
  query: "Question to customer",
  reply: "Customer reply",
  approve: "Review decision",
  issue: "Document issued",
  reject: "Rejection and refund requested",
  refunded: "Refund confirmed",
};

export default function AdminDesignDetail() {
  const { id } = useParams<{ id: string }>();
  const designId = Number(id);
  const utils = trpc.useUtils();
  const detail = trpc.admin.designDetail.useQuery(
    { designId },
    { refetchOnWindowFocus: false }
  );
  const [mode, setMode] = useState<
    "query" | "reject" | "approve" | "issue" | null
  >(null);
  const [decision, setDecision] = useState<{
    designId: number;
    version: number;
  } | null>(null);
  const [pack, setPack] = useState(emptyPack);
  const [note, setNote] = useState("");
  const [revision, setRevision] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  function select(value: typeof mode) {
    setDecision(
      value && detail.data
        ? { designId, version: detail.data.reviewVersion }
        : null
    );
    setMode(value);
    setNote("");
    setPack(emptyPack());
    setRevision("");
    setConfirmed(false);
  }
  const action = trpc.review.action.useMutation({
    onError: () => {
      select(null);
    },
    onSuccess: () => {
      select(null);
      toast.success("Review record updated");
    },
    onSettled: async () => {
      await Promise.all([
        detail.refetch(),
        utils.admin.designs.invalidate(),
        utils.admin.stats.invalidate(),
      ]);
    },
  });
  if (detail.isLoading) return <p role="status">Loading submission…</p>;
  const row = detail.data;
  if (!row)
    return (
      <p role="alert">
        This submission is unavailable.{" "}
        <Link href="/designs">Review queue</Link>
      </p>
    );
  const state = row.reviewState;
  const result = row.calculationResult as DesignResult | null;
  const warnings = result?.warnings ?? [];
  const target = { designId, version: row.reviewVersion };
  const canAct =
    !!row.snapshotHash &&
    row.paymentStatus === "completed" &&
    state !== "ISSUED";
  const waiting =
    row.startChoice === "consumer_later" &&
    (!row.reviewNotBefore || row.reviewNotBefore.getTime() > Date.now());
  const outstanding = row.mail.filter(item => !item.sentAt);
  const title = {
    query: "Ask for information",
    approve: "Approve review",
    issue: "Issue PDF and email customer",
    reject: "Reject and refund",
  };
  function submit() {
    if (
      !decision ||
      decision.designId !== target.designId ||
      decision.version !== target.version
    ) {
      select(null);
      return;
    }
    if (mode === "query")
      return action.mutate({ ...decision, action: mode, note });
    if (!confirmed) return;
    if (mode === "reject")
      action.mutate({ ...decision, action: mode, note, confirmed: true });
    if (mode === "approve")
      action.mutate({
        ...decision,
        action: mode,
        note,
        revision,
        ...(row?.termsVersion === TERMS_VERSION ? { pack } : {}),
        confirmed: true,
      });
    if (mode === "issue")
      action.mutate({ ...decision, action: mode, confirmed: true });
  }
  return (
    <div className="max-w-6xl mx-auto text-[#0B192C] space-y-5">
      <Link
        href="/designs"
        className="inline-flex gap-2 items-center min-h-11 underline"
      >
        <ArrowLeft size={16} /> Review queue
      </Link>
      <header className="flex flex-wrap gap-4 items-center justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold break-words">{row.projectName}</h1>
          <p className="mt-2 font-mono text-xs break-all">
            {row.certificateRef}
          </p>
        </div>
        <strong className="rounded bg-slate-200 px-3 py-2">
          {row.sandbox && row.snapshotHash ? "Test · " : ""}
          {statusLabel(state, row.paymentStatus)}
        </strong>
      </header>
      <p className="review-mark text-center font-bold text-sm text-amber-950 bg-amber-100 border-y border-amber-300 p-3">
        {PRELIMINARY}
      </p>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(19rem,1fr)]">
        <div className="space-y-5 min-w-0">
          <section className={panel}>
            <h2 className="text-xl font-bold">Project and plant</h2>
            <dl className="space-y-2 text-sm">
              {[
                ["Site", row.siteLocation],
                ["Client", row.clientName],
                ["Contact", row.customerEmail],
                ["Geometry", row.rigSource],
                ["Loading sheet", row.loadSource],
                [
                  "Payment",
                  "£" +
                    (row.amountPence / 100).toFixed(2) +
                    " · " +
                    row.paymentStatus,
                ],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3"
                >
                  <dt className="text-slate-600">{k}</dt>
                  <dd className="break-words">{v || "Unrecorded"}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className={panel}>
            <h2 className="text-xl font-bold">Calculation inputs</h2>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Object.entries(
                (row.calculationInputs as Record<string, unknown>) ?? {}
              ).map(([key, value]) => (
                <div key={key} className="min-w-0 border-b pb-2">
                  <dt className="text-sm break-words text-slate-600">
                    {inputLabels[key] || key}
                  </dt>
                  <dd className="font-mono break-words">
                    {typeof value === "boolean"
                      ? value
                        ? "Yes"
                        : "No"
                      : String(value)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="font-semibold">{result?.summary}</p>
          </section>
          <section className={panel}>
            {result?.engineVersion ? (
              <AuditTrail result={result} />
            ) : (
              <p>Legacy calculation. Reconciliation required.</p>
            )}
          </section>
        </div>
        <aside className="min-w-0 space-y-5">
          <section className={panel}>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <AlertTriangle size={20} aria-hidden /> Review warnings
            </h2>
            <p>
              Confirm the ground investigation, plant configuration, supplier
              loads and project check requirements.
            </p>
            {warnings.map(message => (
              <p
                key={message}
                className="border-l-4 border-amber-500 pl-3 text-sm"
              >
                {message}
              </p>
            ))}
            {!row.snapshotHash && (
              <p role="alert">
                Legacy record. Reconcile manually before accepting a new
                submission.
              </p>
            )}
          </section>
          <section className={panel}>
            <h2 className="text-xl font-bold">Decision</h2>
            <p>
              Reviewer ·{" "}
              {row.reviewerName || row.configuredReviewer || "Not configured"}
            </p>
            {row.termsVersion && row.startChoice && (
              <p>
                Terms {row.termsVersion} · {startLabels[row.startChoice]}
              </p>
            )}
            {waiting && (
              <p role="status">
                Consumer requested a deferred start. Review available from{" "}
                {row.reviewNotBefore?.toLocaleDateString("en-GB", {
                  timeZone: "Europe/London",
                }) || "a date to be confirmed"}
                . Rejection and refund remain available.
              </p>
            )}
            {row.reviewedAt && (
              <p>
                Revision {row.revision} · {date(row.reviewedAt)}
              </p>
            )}
            {row.sha256 && (
              <p className="font-mono text-xs break-all">
                Archived SHA-256
                <br />
                {row.sha256}
              </p>
            )}
            {row.termsVersion === TERMS_VERSION &&
              row.reviewNotes &&
              row.revision && (
                <details>
                  <summary className="font-bold cursor-pointer">
                    Recorded customer-facing project details
                  </summary>
                  {packFields.map(([key, label]) => (
                    <div key={key} className="mt-4">
                      <strong>{label}</strong>
                      <p className="whitespace-pre-wrap break-words">
                        {row.issueDetails?.[key] ||
                          "Unavailable. Reconcile before issue."}
                      </p>
                    </div>
                  ))}
                </details>
              )}
            <fieldset className="space-y-4" disabled={action.isPending}>
              {canAct && !mode && (
                <div className="flex flex-wrap gap-2">
                  {state === "PAID_AWAITING_REVIEW" && !waiting && (
                    <button
                      className={button}
                      onClick={() =>
                        action.mutate({ ...target, action: "begin" })
                      }
                    >
                      Start review
                    </button>
                  )}
                  {state === "UNDER_REVIEW" && (
                    <>
                      <button
                        className={button}
                        onClick={() => select("approve")}
                      >
                        Approve
                      </button>
                      <button
                        className={button}
                        onClick={() => select("query")}
                      >
                        Query
                      </button>
                    </>
                  )}
                  {state === "APPROVED" && (
                    <button className={button} onClick={() => select("issue")}>
                      Issue pack
                    </button>
                  )}
                  <button
                    className="px-4 py-3 font-semibold border border-red-700 text-red-800 rounded"
                    onClick={() => select("reject")}
                  >
                    Reject
                  </button>
                </div>
              )}
              {canAct && mode && (
                <form
                  className="space-y-4"
                  onSubmit={e => {
                    e.preventDefault();
                    submit();
                  }}
                >
                  <h3 className="font-bold">{title[mode]}</h3>
                  {mode === "approve" && (
                    <label className="block">
                      Revision
                      <input
                        className="block border rounded p-2 w-full"
                        required
                        maxLength={24}
                        value={revision}
                        onChange={e => setRevision(e.target.value)}
                      />
                    </label>
                  )}
                  {mode === "approve" && row.termsVersion === TERMS_VERSION && (
                    <fieldset className="space-y-4">
                      <legend className="font-bold">
                        Project record for the issued PDF
                      </legend>
                      <p>
                        David must check and complete every field below for this
                        revision. These entries will be visible to the customer.
                        Keep private review notes separate.
                      </p>
                      {packFields.map(([key, label, hint]) => (
                        <label key={key} className="block">
                          <span className="font-semibold">{label}</span>
                          <span
                            className="block text-sm text-slate-600"
                            id={"hint-" + key}
                          >
                            {hint}
                          </span>
                          <textarea
                            name={key}
                            aria-label={label}
                            aria-describedby={"hint-" + key}
                            value={pack[key]}
                            onChange={e =>
                              setPack({ ...pack, [key]: e.target.value })
                            }
                            maxLength={1200}
                            rows={4}
                            required
                            className="block border rounded p-2 w-full"
                          />
                        </label>
                      ))}
                    </fieldset>
                  )}
                  {mode !== "issue" && (
                    <label className="block">
                      {mode === "approve"
                        ? "Private review notes"
                        : mode === "reject"
                          ? "Reason shared with customer"
                          : "Question for customer"}
                      <textarea
                        className="block border rounded p-2 w-full"
                        rows={4}
                        maxLength={3000}
                        required
                        value={note}
                        onChange={e => setNote(e.target.value)}
                      />
                    </label>
                  )}
                  {mode !== "query" && (
                    <label className="flex gap-3 items-start">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0"
                        required
                        checked={confirmed}
                        onChange={e => setConfirmed(e.target.checked)}
                      />
                      {mode === "approve"
                        ? "I have reviewed these inputs, evidence, warnings and calculations and accept this revision."
                        : mode === "issue"
                          ? "Issue this revision once and email the stored copy."
                          : "Reject this submission and request a full refund of £" +
                            (row.amountPence / 100).toFixed(2) +
                            "."}
                    </label>
                  )}
                  <div className="flex gap-3 flex-wrap">
                    <button className={button}>
                      {mode === "query" ? "Send question" : title[mode]}
                    </button>
                    <button
                      type="button"
                      className="underline px-2"
                      onClick={() => select(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
              {row.paymentStatus === "refund_pending" && (
                <button
                  className={button}
                  onClick={() =>
                    action.mutate({ ...target, action: "retryRefund" })
                  }
                >
                  Reconcile refund
                </button>
              )}
              {outstanding.length > 0 && (
                <div className="space-y-2">
                  <p className="text-amber-950">
                    Mail outstanding · {outstanding.map(m => m.kind).join(", ")}
                  </p>
                  <button
                    className={button}
                    onClick={() =>
                      action.mutate({ ...target, action: "retryMail" })
                    }
                  >
                    Retry delivery
                  </button>
                </div>
              )}
            </fieldset>
            {action.isError && (
              <p role="alert" className="text-red-800">
                {action.error.message}
              </p>
            )}
          </section>
          <section className={panel}>
            <h2 className="text-xl font-bold">Review history</h2>
            <ol className="space-y-4">
              {row.events.map(event => (
                <li key={event.version} className="border-l-2 pl-3 break-words">
                  <strong>{labels[event.action] || event.action}</strong>
                  <p className="text-slate-600 text-sm">
                    {date(event.createdAt)}
                  </p>
                  {event.note && (
                    <p className="whitespace-pre-wrap">{event.note}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
