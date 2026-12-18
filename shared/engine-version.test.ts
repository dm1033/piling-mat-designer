import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "./canonical";
import { ENGINE_SOURCE_SHA256, ENGINE_VERSION, SCREEN_SOURCE_SHA256, SCREEN_VERSION } from "./engine-version";

const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

describe("recorded versions identify the code", () => {
  it("the engine source is the one ENGINE_VERSION names", () => {
    // If this fails the engine has been edited. Bump ENGINE_VERSION and update
    // the hash together, so results from the old and new code stay distinguishable.
    expect(sha("client/src/lib/bre470-calc.ts"), `engine changed; bump ${ENGINE_VERSION}`).toBe(ENGINE_SOURCE_SHA256);
  });

  it("the screening source is the one SCREEN_VERSION names", () => {
    expect(sha("shared/design-screening.ts"), `screen changed; bump ${SCREEN_VERSION}`).toBe(SCREEN_SOURCE_SHA256);
  });

  it("the engine version says it is unverified", () => {
    expect(ENGINE_VERSION).toMatch(/unverified/);
  });
});

describe("canonicalJson", () => {
  it("gives the same text whatever order the keys arrive in", () => {
    expect(canonicalJson({ b: 1, a: { d: [1, { z: 1, y: 2 }], c: "x" } }))
      .toBe(canonicalJson({ a: { c: "x", d: [1, { y: 2, z: 1 }] }, b: 1 }));
    expect(canonicalJson({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
  });

  it("keeps array order, which is meaningful", () => {
    expect(canonicalJson([1, 2])).not.toBe(canonicalJson([2, 1]));
  });

  it("drops undefined members and distinguishes null", () => {
    expect(canonicalJson({ a: undefined, b: null })).toBe('{"b":null}');
  });

  it("refuses values JSON would silently corrupt", () => {
    expect(() => canonicalJson({ a: NaN })).toThrow();
    expect(() => canonicalJson({ a: Infinity })).toThrow();
    expect(() => canonicalJson({ a: new Date(0) })).toThrow();
    expect(() => canonicalJson({ a: BigInt(1) })).toThrow();
  });

  it("round-trips through JSON.parse to the same canonical text", () => {
    const v = { w: 0.7, q: [200, 300.5], s: "φ′ 40°", n: null, t: true };
    expect(canonicalJson(JSON.parse(canonicalJson(v)))).toBe(canonicalJson(v));
  });
});
