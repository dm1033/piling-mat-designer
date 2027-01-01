import { auditValue, type DesignResult } from "@shared/bre470-calc";
import { PRELIMINARY } from "@shared/review";
import { useState } from "react";

export default function AuditTrail({
  result,
  deferSteps = false,
}: {
  result: DesignResult;
  deferSteps?: boolean;
}) {
  const [requested, show] = useState(false);
  return (
    <details
      className="audit-trail group min-w-0 rounded-lg border bg-white text-[#0B192C]"
      onToggle={event => {
        if (deferSteps && event.currentTarget.open) show(true);
      }}
    >
      <summary className="cursor-pointer p-5 font-bold text-lg">
        Calculation audit trail{" "}
        <span className="text-sm font-normal text-slate-600">
          ({result.steps.length} sections)
        </span>
      </summary>
      <div className="px-4 pb-4">
        <strong className="block text-xs mb-2 text-amber-900">
          {PRELIMINARY}
        </strong>
        <p className="text-sm mb-3 text-slate-600">
          Engine {result.engineVersion}. All substituted values retain
          calculation precision. Clause and table references need confirmation
          against the licensed guidance.
        </p>
        {deferSteps && !requested && (
          <noscript>Turn on JavaScript to view the individual steps.</noscript>
        )}
        {(!deferSteps || requested) &&
          result.steps.map((step, index) => (
            <details className="border-t" key={step.id}>
              <summary className="cursor-pointer py-4 font-semibold">
                {index + 1}. {step.title}
              </summary>
              <p className="text-sm text-slate-600 mb-3">{step.reference}</p>
              <dl className="border-t divide-y">
                {step.lines.map((entry, i) => (
                  <div key={i} className="py-3 text-sm min-w-0">
                    <dt className="flex flex-wrap justify-between gap-2 font-semibold">
                      <span>{entry.symbol}</span>
                      <span
                        title={entry.formula}
                        className="font-mono [overflow-wrap:anywhere]"
                      >
                        {auditValue(entry)}
                      </span>
                    </dt>
                    <dd className="mt-1 text-slate-700 [overflow-wrap:anywhere]">
                      {entry.formula}
                      <br />
                      <span className="font-mono">{entry.substitution}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
      </div>
    </details>
  );
}
