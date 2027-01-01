import { Suspense, useState, useRef } from "react";
import { Expand, X } from "lucide-react";
import {
  platformSheet,
  sheetHeight,
  sheetWidth,
  type DrawingInput,
  type View,
} from "@shared/platform-sheet";
import { PRELIMINARY } from "@shared/review";
import { svgStrokes } from "./svg-strokes";
export const views: Record<View, string> = {
  section: "Section A–A",
  case1: "Load case 1",
  case2: "Load case 2",
};
type SheetProps = { input: DrawingInput; thickness?: number };
export function Sheet({
  input,
  view,
  thickness,
  compact = false,
}: SheetProps & { view: View; compact?: boolean }) {
  const marks = platformSheet(input, view, thickness);
  return (
    <svg
      className="sheet"
      viewBox={"0 0 " + sheetWidth + " " + sheetHeight}
      role="img"
      aria-label={
        views[view] +
        ". " +
        marks
          .filter(m => m.kind === "text")
          .map(m => m.value)
          .join(". ") +
        ". " +
        PRELIMINARY
      }
    >
      {(compact ? svgStrokes(marks) : marks).map((m, i) =>
        m.kind === "path" ? (
          <path
            key={i}
            d={m.d}
            fill={m.fill ?? "none"}
            stroke={m.stroke}
            strokeWidth={m.width}
            strokeDasharray={m.dash?.join(" ")}
          />
        ) : (
          <text
            key={i}
            x={m.x}
            y={m.y}
            fontWeight={m.bold ? 650 : 500}
            textAnchor={m.align}
            fontSize={m.size}
            fill={m.ink}
          >
            {m.value}
          </text>
        )
      )}
    </svg>
  );
}
export function SheetViewer(props: SheetProps) {
  const [view, set] = useState<View>("section");
  const [expanded, setExpanded] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const controls = (modal = false) => (
    <div className="sheet-tabs">
      {(Object.keys(views) as View[]).map(k => (
        <button
          type="button"
          key={k}
          aria-pressed={view === k}
          onClick={() => set(k)}
        >
          {views[k]}
        </button>
      ))}
      <button
        type="button"
        aria-label={modal ? "Close drawing" : "Enlarge drawing"}
        className="full"
        onClick={() => {
          if (modal) ref.current?.close();
          else {
            setExpanded(true);
            ref.current?.showModal();
          }
        }}
      >
        {modal ? <X /> : <Expand />}
      </button>
    </div>
  );
  return (
    <>
      {controls()}
      <div className="drawing-bg">
        <Suspense fallback={null}>
          <Sheet {...props} view={view} compact />
        </Suspense>
      </div>
      <div className="stamp">{PRELIMINARY}</div>
      <dialog
        ref={ref}
        onClose={() => setExpanded(false)}
        aria-label="Enlarged preliminary drawing"
      >
        {controls(true)}
        <div className="stamp">{PRELIMINARY}</div>
        <div className="large-drawing drawing-bg" tabIndex={0}>
          {expanded && <Sheet {...props} view={view} />}
        </div>
        <p>Scroll across to read the dimensions on a small screen.</p>
      </dialog>
    </>
  );
}
