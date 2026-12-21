import { useState } from "react";
import type { readInputs } from "@/lib/calculator-form";
import CrossSection from "./CrossSection";
import PlanView from "./PlanView";
import { measure } from "./DrawingTools";

const views = ["Cross-section", "Plan 1", "Plan 2"] as const;

export default function PlatformDrawing({
  inputs,
  thickness,
}: {
  inputs: ReturnType<typeof readInputs>;
  thickness?: number;
}) {
  const [view, setView] = useState(0);
  const length = view === 1 ? inputs.L1 : inputs.L2;
  const q = view === 1 ? inputs.q1k : inputs.q2k;
  const measurements =
    view === 0
      ? [
          ["Track width W", measure(inputs.W)],
          ["Thickness D", measure(thickness, "mm")],
          ["Reinforcement", inputs.useReinforcement ? "Included" : "None"],
        ]
      : [
          ["Track width W", measure(inputs.W)],
          ["Length L" + view, measure(length)],
          ["Pressure q" + view + "k", measure(q, "kPa")],
        ];
  return (
    <section className="calc-sheet" aria-label="Platform diagrams">
      <div className="calc-tabs">
        <div
          role="tablist"
          aria-label="Diagram"
          onKeyDown={e => {
            const next = (
              {
                ArrowRight: (view + 1) % views.length,
                ArrowLeft: (view + views.length - 1) % views.length,
                Home: 0,
                End: views.length - 1,
              } as Record<string, number>
            )[e.key];
            if (next === undefined) return;
            e.preventDefault();
            setView(next);
            document.getElementById("tab-" + next)?.focus();
          }}
        >
          {views.map((label, i) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={view === i}
              aria-controls="diagram"
              id={"tab-" + i}
              tabIndex={view === i ? 0 : -1}
              onClick={() => setView(i)}
            >
              {label}
              {i !== 0 && <span className="sr-only">, load case {i}</span>}
            </button>
          ))}
        </div>
        <span>Not to scale</span>
      </div>
      <div
        role="tabpanel"
        id="diagram"
        tabIndex={0}
        aria-labelledby={"tab-" + view}
      >
        {view === 0 ? (
          <CrossSection
            thickness={thickness}
            trackWidth={inputs.W}
            subgradeType={inputs.subgradeType}
            useReinforcement={inputs.useReinforcement}
          />
        ) : (
          <PlanView
            trackWidth={inputs.W}
            trackLength={length}
            loadCase={view === 1 ? 1 : 2}
          />
        )}
        <p className="calc-caption">
          <span className="calc-nts">Not to scale · </span>
          {view === 0
            ? (inputs.useReinforcement
                ? "Dashed line shows reinforcement. "
                : "") +
              (thickness
                ? "Schematic only."
                : "Enter the inputs to calculate D.")
            : `Hatching shows effective contact areas for case ${view}.`}
        </p>
        <dl className="calc-measures">
          {measurements.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
