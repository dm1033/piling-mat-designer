/** Diagram coordinates are schematic. They are never calculation inputs. */
export function measure(value: number | undefined, unit = "m") {
  return value && Number.isFinite(value) && value > 0
    ? value + " " + unit
    : "—";
}

export function Dimension({
  x,
  y,
  length,
  vertical = false,
  label,
}: {
  x: number;
  y: number;
  length: number;
  vertical?: boolean;
  label: string;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${vertical ? 90 : 0})`}
      fill="#085951"
    >
      <path
        d={`M0 -8V8 M0 0H${length} M${length} -8V8`}
        stroke="currentColor"
        color="#085951"
        strokeWidth="1.7"
      />
      <path d={`M0 0L10 -4V4Z M${length} 0l-10 -4v8Z`} />
      <text
        textAnchor="middle"
        x={length / 2}
        y={-12}
        fontSize="21"
        transform={vertical ? `rotate(-90 ${length / 2} -21)` : undefined}
      >
        {label}
      </text>
    </g>
  );
}
