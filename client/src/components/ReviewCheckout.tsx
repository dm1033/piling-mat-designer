import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { REVIEW_NOTICE } from "@shared/review";
import { rememberInputs, type CalculatorForm } from "@/lib/calculator-form";
import type { DesignInputs } from "@shared/bre470-calc";
import PromoCodeInput, { type AppliedPromo } from "./PromoCodeInput";

export default function ReviewCheckout({
  form,
  inputs,
}: {
  form: CalculatorForm;
  inputs: DesignInputs;
}) {
  const { isAuthenticated, loading } = useAuth();
  const product = trpc.design.product.useQuery();
  const [requestId] = useState(() => crypto.randomUUID());
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const [storageError, setStorageError] = useState(false);
  const purchase = trpc.design.createCheckout.useMutation({
    onSuccess: ({ checkoutUrl }) => {
      rememberInputs(form);
      window.location.assign(checkoutUrl);
    },
  });
  const price = promo?.discountedDesignPrice ?? 29999;
  const enabled = product.data?.available;
  const action = "Submit for engineering review — £" + (price / 100).toFixed(2);
  return (
    <section
      id="review"
      tabIndex={-1}
      className="rounded-lg border bg-white p-5 space-y-4"
    >
      <h2 className="text-xl font-bold">Engineering review</h2>
      <p>{REVIEW_NOTICE}</p>
      {loading || product.isLoading ? (
        <p role="status">Checking availability…</p>
      ) : !enabled ? (
        <p className="text-slate-700">
          Online checkout is currently unavailable. Contact the team for a
          project quote.
        </p>
      ) : !isAuthenticated ? (
        <div className="space-y-3">
          <p>
            Sign in before checkout. Your entries can be restored in this tab
            for 30 minutes.
          </p>
          <button
            className="calc-submit"
            type="button"
            onClick={() => {
              if (!rememberInputs(form) && !storageError) {
                setStorageError(true);
                return;
              }
              window.location.assign(getLoginUrl());
            }}
          >
            {action}
          </button>
          {storageError && (
            <p role="alert">
              Storage is disabled, so your entries cannot be saved. Select the
              button again to sign in without saving.
            </p>
          )}
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={e => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const field = (key: string) => String(data.get(key) || "").trim();
            purchase.mutate({
              requestId,
              projectName: field("projectName"),
              clientName: field("clientName") || undefined,
              siteLocation: field("siteLocation") || undefined,
              loadSource: field("loadSource"),
              rigId: form.rigId || undefined,
              calculationInputs: inputs,
              promotionCodeId: promo?.promotionCodeId,
            });
          }}
        >
          <fieldset disabled={purchase.isPending} className="space-y-4">
            <label className="calc-label">
              Project name
              <input
                name="projectName"
                required
                maxLength={256}
                className="calc-control mt-2"
              />
            </label>
            <label className="calc-label">
              Site location (optional)
              <input
                name="siteLocation"
                maxLength={256}
                className="calc-control mt-2"
              />
            </label>
            <label className="calc-label">
              Client (optional)
              <input
                name="clientName"
                maxLength={256}
                className="calc-control mt-2"
              />
            </label>
            <label className="calc-label">
              Supplier loading sheet reference, date and revision
              <input
                name="loadSource"
                required
                maxLength={240}
                className="calc-control mt-2"
              />
            </label>
            <PromoCodeInput
              onApply={setPromo}
              onRemove={() => setPromo(null)}
              appliedPromo={promo}
              disabled={purchase.isPending}
            />
            <button type="submit" className="calc-submit">
              {purchase.isPending ? "Opening Stripe…" : action}
            </button>
          </fieldset>
          {purchase.isError && (
            <p className="text-red-800" role="alert">
              {purchase.error.message}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
