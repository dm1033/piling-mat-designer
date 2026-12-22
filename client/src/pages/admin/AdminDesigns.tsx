import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Inbox } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { statusLabel } from "@shared/review";

export default function AdminDesigns() {
  const {
    data: orders,
    isLoading,
    isError,
  } = trpc.admin.designs.useQuery(undefined, { refetchInterval: 60000 });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("active");
  if (isLoading) return <p role="status">Loading review queue…</p>;
  if (isError || !orders)
    return <p role="alert">Couldn’t load the review queue. Please refresh.</p>;
  const visible = orders.filter(row => {
    if (
      filter === "active" &&
      ["DRAFT", "REJECTED_REFUNDED", "ISSUED"].includes(row.reviewState) &&
      !row.deliveryPending
    )
      return false;
    if (filter === "query" && row.reviewState !== "QUERIED") return false;
    if (filter === "mail" && !row.deliveryPending) return false;
    if (
      filter === "closed" &&
      !["REJECTED_REFUNDED", "ISSUED"].includes(row.reviewState)
    )
      return false;
    return [
      row.certificateRef,
      row.projectName,
      row.customerEmail,
      row.siteLocation,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });
  return (
    <section className="max-w-6xl mx-auto space-y-5">
      <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
        <Inbox size={18} aria-hidden /> Engineering review
      </div>
      <h1 className="text-3xl font-bold text-[#0B192C]">Review queue</h1>
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label="Search reviews"
          placeholder="Project, reference or email"
          className="flex-1 min-w-48 bg-white border border-slate-400 rounded p-3"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <select
          aria-label="Filter reviews"
          className="bg-white border border-slate-400 rounded px-3 min-h-12"
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >
          <option value="active">Needs attention</option>
          <option value="query">Awaiting reply</option>
          <option value="mail">Mail outstanding</option>
          <option value="closed">Closed reviews</option>
          <option value="all">All submissions</option>
        </select>
      </div>
      <p role="status" className="text-sm text-slate-600">
        {visible.length} of {orders.length} submissions
      </p>
      <ul className="divide-y bg-white border rounded-lg">
        {visible.map(row => (
          <li key={row.id}>
            <Link
              href={"/designs/" + row.id}
              className="block p-5 hover:bg-slate-50"
            >
              <div className="flex justify-between items-center gap-4 flex-wrap">
                <div className="min-w-0 break-words">
                  <strong className="text-lg">
                    {row.sandbox && row.snapshotHash ? "Test · " : ""}
                    {row.projectName || "Untitled submission"}
                  </strong>
                  <p className="font-mono text-xs break-all my-1">
                    {row.certificateRef}
                  </p>
                  <p className="text-sm text-slate-600">
                    {row.siteLocation} ·{" "}
                    {new Date(row.createdAt).toLocaleDateString("en-GB")}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-sm">
                    <p className="font-bold">
                      {row.snapshotHash
                        ? statusLabel(row.reviewState, row.paymentStatus)
                        : "Legacy · reconcile manually"}
                    </p>
                    {Boolean(row.deliveryPending) && (
                      <p className="text-amber-900">Mail outstanding</p>
                    )}
                  </div>
                  <ArrowRight size={18} aria-hidden />
                </div>
              </div>
            </Link>
          </li>
        ))}
        {!visible.length && (
          <li className="p-8 text-center">No matching submissions</li>
        )}
      </ul>
    </section>
  );
}
