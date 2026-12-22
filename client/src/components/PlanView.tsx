import { useId } from "react";
import { Dimension, measure } from "./DrawingTools";

/** One pair of effective contact areas per supplier load case. A loaded
 * length is not the physical length of the machine's crawler. */
export default function PlanView({
  trackWidth,
  trackLength,
  loadCase,
}: {
  trackWidth: number;
  trackLength: number;
  loadCase: 1 | 2;
}) {
  const id = useId();
  const width = trackWidth > 0 ? 30 + (62 * trackWidth) / (1 + trackWidth) : 54;
  const length =
    trackLength > 0 ? 68 + (270 * trackLength) / (2 + trackLength) : 240;
  const start = 330 - length / 2;
  const description = `Plan, not to scale. Case ${loadCase} effective loaded areas, each ${measure(trackWidth)} wide by ${measure(trackLength)} long.`;
  return (
    <svg
      className="calc-drawing"
      role="img"
      aria-label={description}
      viewBox="0 0 660 310"
    >
      <title>{description}</title>
      <defs>
        <pattern id={id} patternUnits="userSpaceOnUse" width="12" height="12">
          <rect width="12" height="12" fill="#c0ebe3" />
          <path d="M0 12L12 0" stroke="#82c5b7" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect
        x="48"
        y="14"
        width="564"
        height="282"
        rx="2"
        stroke="#859ba5"
        strokeWidth="1.5"
        strokeDasharray="10 5"
        fill="#eff3f3"
      />
      <path
        d="M36 164H624M330 4V306"
        stroke="#859ba5"
        strokeDasharray="14 4 3 4"
        strokeWidth="1.3"
      />
      <g stroke="#355069" strokeWidth="2" fill="#e7edf1">
        <path d="M248 92V235H275V92ZM384 92V235H411V92Z" />
        <rect x="231" y="128" width="198" height="71" rx="5" fill="#b7c8d3" />
        <circle cx="330" cy="164" r="39" fill="#d4e1e7" />
        <circle cx="330" cy="164" r="29" fill="none" />
        <path d="M231 134H271V193H231M239 142H262M239 150H262M239 158H262M239 166H262M239 174H262M239 182H262" />
        <rect x="361" y="135" width="61" height="50" rx="2" fill="#e0ab57" />
        <rect x="367" y="140" width="40" height="37" rx="3" fill="#4a6f82" />
        <path d="M307 164H353M330 141V187" strokeDasharray="7 2" />
      </g>
      {[95, 233].map(y => (
        <g key={y}>
          <rect
            x="152"
            y={y - width / 2}
            width="356"
            height={width}
            rx="8"
            fill="#34495c"
            stroke="#243c50"
            strokeWidth="2"
          />
          {Array.from({ length: 29 }, (_, i) => (
            <path
              key={i}
              d={`M${162 + i * 12} ${y - width / 2 + 3}v${width - 6}`}
              stroke="#91a7b5"
              strokeWidth="2.5"
            />
          ))}
          <rect
            x={start}
            y={y - width / 2}
            width={length}
            height={width}
            fill={`url(#${id})`}
            stroke="#07574f"
            strokeWidth="2.5"
          />
        </g>
      ))}
      <path
        d={`M${start} ${95 - width / 2}V29 M${start + length} ${95 - width / 2}V29 M508 ${233 - width / 2}H558 M508 ${233 + width / 2}H558`}
        stroke="#4b7072"
        fill="none"
        strokeWidth="1.5"
      />
      <Dimension x={start} y={35} length={length} label={"L" + loadCase} />
      <Dimension
        x={552}
        y={233 - width / 2}
        length={width}
        label="W"
        vertical
      />
    </svg>
  );
}
