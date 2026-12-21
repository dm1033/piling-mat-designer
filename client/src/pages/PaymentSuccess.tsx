import { useEffect } from "react";
import { forgetInputs } from "@/lib/calculator-form";
import { trpc } from "@/lib/trpc";
import { Link, useSearch } from "wouter";
import { REVIEW_NOTICE } from "@shared/review";
import { useAuth } from "@/_core/hooks/useAuth";

export default function PaymentSuccess() {
  const id = Number(new URLSearchParams(useSearch()).get("design_id"));
  useEffect(forgetInputs, []);
  const { isAuthenticated } = useAuth();
  const { data } = trpc.design.list.useQuery(undefined, {
    enabled: isAuthenticated && Number.isSafeInteger(id) && id > 0,
    refetchInterval: query =>
      query.state.data?.some(d => d.id === id && d.paymentStatus === "pending")
        ? 3000
        : false,
  });
  const paid = data?.find(d => d.id === id && d.paymentStatus === "completed");
  return (
    <main className="container max-w-xl py-20 space-y-6">
      <p className="font-mono text-sm">BRE470 / Engineering review</p>
      <h1 className="font-heading font-bold text-3xl" role="status">
        {paid ? "Payment received" : "Awaiting payment confirmation"}
      </h1>
      {paid && (
        <p>
          Design reference <strong>{paid.certificateRef}</strong>
        </p>
      )}
      <p>{REVIEW_NOTICE}</p>
      <Link className="inline-block underline p-3" href="/status">
        Check review status
      </Link>
      <Link className="inline-block underline p-3" href="/my-designs">
        My designs
      </Link>
      <Link className="inline-block underline p-3" href="/calculator">
        Free calculator
      </Link>
    </main>
  );
}
