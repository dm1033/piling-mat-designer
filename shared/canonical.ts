/**
 * Canonical JSON: one byte sequence for one value, whatever order the keys
 * arrived in. This is what gets hashed and what gets stored, so that a hash on
 * a sign-off or an audit event identifies exactly one set of inputs or results.
 *
 * Object keys are sorted; undefined members are dropped; anything that JSON
 * cannot represent exactly (NaN, Infinity, functions, bigint) is refused
 * rather than silently turned into null.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  switch (typeof value) {
    case "string":
    case "boolean":
      return JSON.stringify(value);
    case "number":
      if (!Number.isFinite(value)) throw new Error("canonicalJson: non-finite number");
      return JSON.stringify(value);
    case "object": {
      if (Array.isArray(value)) {
        return `[${value.map(v => (v === undefined ? "null" : canonicalJson(v))).join(",")}]`;
      }
      if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) {
        throw new Error("canonicalJson: only plain objects and arrays are supported");
      }
      const obj = value as Record<string, unknown>;
      const parts: string[] = [];
      for (const key of Object.keys(obj).sort()) {
        if (obj[key] === undefined) continue;
        parts.push(`${JSON.stringify(key)}:${canonicalJson(obj[key])}`);
      }
      return `{${parts.join(",")}}`;
    }
    default:
      throw new Error(`canonicalJson: unsupported type ${typeof value}`);
  }
}
