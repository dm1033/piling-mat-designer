import { useId } from "react";
import type { SubgradeType } from "@shared/bre470-calc";
import { Dimension, measure } from "./DrawingTools";

interface CrossSectionProps {
  thickness?: number;
  trackWidth: number;
  subgradeType: SubgradeType;
  useReinforcement: boolean;
}

function Track({ x, width }: { x: number; width: number }) {
  return (
    <g transform={`translate(${x - width / 2} 116)`}>
      <rect
        width={width}
        height="43"
        rx="5"
        fill="#263c52"
        stroke="#0b192c"
        strokeWidth="2"
      />
      {[0, 1, 2, 3, 4].map(i => (
        <g key={i} transform={`translate(0 ${2 + 8 * i})`}>
          <rect x="2" width={width - 4} height="6" rx="1" fill="#65788a" />
          <path d={`M3 1H${width - 3}`} stroke="#a7b9c4" />
          {[0.18, 0.82].map(f => (
            <circle key={f} cx={f * width} cy="3.5" r="1.3" fill="#0b192c" />
          ))}
        </g>
      ))}
    </g>
  );
}

function Rig({ width }: { width: number }) {
  return (
    <g strokeLinejoin="round" stroke="#132a41" strokeWidth="2" fill="#e2ac56">
      {/* Undercarriage, slew ring and body */}
      <path d="M216 114H444V140H398L390 134H270L262 140H216Z" fill="#243e55" />
      <path d="M249 119H411V128H249Z" fill="#677d8d" />
      <rect x="276" y="103" width="108" height="10" rx="3" fill="#253f57" />
      <path d="M205 83H458V103H202V89Z" />
      <path d="M213 103H446M223 97H264M396 97H437" strokeWidth="3" />
      <path d="M214 83V56L224 48H286V83Z" />
      {[55, 61, 67, 73].map(y => (
        <path d={`M227 ${y}H264`} key={y} />
      ))}
      <path d="M218 47V38H272V47M233 38V47M257 38V47" fill="none" />
      {/* Glazed operator cab */}
      <path d="M379 82V32H440L448 82Z" />
      <path d="M385 75V38H433L439 75Z" fill="#355d71" />
      <path d="M405 39L387 64V73H394L420 39Z" fill="#517b8c" stroke="none" />
      <path d="M421 38V76M379 30H442" strokeWidth="4" />
      <path d="M447 59H456V43H447" fill="#b0c5cd" />
      <rect x="386" y="20" width="9" height="8" rx="2" />
      {/* Mast break denotes the omitted height of the rig */}
      <path
        d="M279 83L305 24L314 28L294 83ZM382 83L355 24L346 28L367 83Z"
        fill="#69869a"
      />
      <path d="M306 102V16L323 9L334 18L354 10V102Z" />
      <path d="M316 12V100M344 15V100M307 42H353M307 65H353" fill="none" />
      <path d="M322 22V115H338V22" fill="#37566a" />
      <path d="M330 24V109" stroke="#d5e1e4" strokeWidth="3" />
      <path d="M312 69H348V94H312Z" fill="#c78b39" />
      {[319, 341].flatMap(x =>
        [76, 87].map(y => (
          <circle key={x + "-" + y} cx={x} cy={y} r="2" fill="#30485f" />
        ))
      )}
      <Track x={215} width={width} />
      <Track x={445} width={width} />
    </g>
  );
}

export default function CrossSection({
  thickness,
  trackWidth,
  subgradeType,
  useReinforcement,
}: CrossSectionProps) {
  const id = useId();
  // Bound the schematic for legibility. Missing dimensions always read “—”.
  const width = trackWidth > 0 ? 40 + (82 * trackWidth) / (1 + trackWidth) : 72;
  const depth = thickness ? 32 + (62 * thickness) / (520 + thickness) : 54;
  const formation = 160 + depth;
  const description = `Cross-section, not to scale. Track width ${measure(trackWidth)}. ${useReinforcement ? "Reinforced" : "Unreinforced"} platform, preliminary thickness ${measure(thickness, "mm")}, over ${subgradeType} subgrade.`;
  return (
    <svg
      className="calc-drawing"
      role="img"
      aria-label={description}
      viewBox="0 0 660 310"
    >
      <title>{description}</title>
      <defs>
        <pattern
          id={id + "fill"}
          patternUnits="userSpaceOnUse"
          width="48"
          height="28"
        >
          <rect width="48" height="28" fill="#ede3cf" />
          <path
            d="M3 9L7 4L15 6L12 11L5 12Z M24 5L28 8L27 13L20 10Z M35 19L43 14L45 22L38 24Z M13 20L20 16L27 23L21 26Z"
            stroke="#b69c72"
            fill="none"
          />
          <path d="M3 21L10 20L8 24Z M33 3L41 6L39 10Z" fill="#bcaa88" />
        </pattern>
        <pattern
          id={id + "soil"}
          patternUnits="userSpaceOnUse"
          width="24"
          height="16"
        >
          <rect width="24" height="16" fill="#dce4e3" />
          {subgradeType === "cohesive" ? (
            <path
              d="M0 0H10 M14 0H24 M5 8H18"
              stroke="#97acae"
              strokeWidth="1.4"
            />
          ) : (
            <path
              d="M0 2L6 10L12 2M13 9L18 14L24 9"
              stroke="#90a9ac"
              fill="none"
            />
          )}
        </pattern>
      </defs>
      <Rig width={width} />
      <rect
        x="34"
        y={formation}
        width="542"
        height={298 - formation}
        fill={`url(#${id}soil)`}
      />
      <rect
        x="34"
        y="160"
        width="542"
        height={depth}
        fill={`url(#${id}fill)`}
      />
      <path
        d={`M34 160H576 M34 ${formation}H576`}
        stroke="#243f4e"
        strokeWidth="2"
      />
      {useReinforcement && (
        <path
          d={`M36 ${formation - 4}H574`}
          stroke="#00665f"
          strokeDasharray="12 4"
          strokeWidth="5"
        />
      )}
      <g
        fill="#152c41"
        fontSize="18"
        textAnchor="middle"
        strokeWidth="6"
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        <text x="306" y={166 + depth / 2} stroke="#ede3cf">
          Platform fill
        </text>
        <text x="306" y={(298 + formation) / 2 + 6} stroke="#dce4e3">
          {subgradeType === "cohesive" ? "Cohesive" : "Granular"} subgrade
        </text>
      </g>
      <path
        d={`M576 160H607 M576 ${formation}H607 M${215 - width / 2} 114L${127 - width / 2} 87V62 M${215 + width / 2} 114L${127 + width / 2} 87V62`}
        fill="none"
        stroke="#4b7072"
        strokeDasharray="4 4"
        strokeWidth="1.5"
      />
      <Dimension x={600} y={160} length={depth} label="D" vertical />
      <Dimension x={127 - width / 2} y={68} length={width} label="W" />
    </svg>
  );
}
