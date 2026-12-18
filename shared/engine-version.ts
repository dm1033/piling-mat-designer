/**
 * Identifies the calculation code a stored result came from.
 *
 * Each revision records these two versions. The hashes pin the source files:
 * shared/engine-version.test.ts fails if either file changes without its
 * version and hash being updated here, so a result can always be traced to
 * the exact code that produced it.
 *
 * Neither version is a statement that the code is correct. See
 * docs/engine-verification.md.
 */
export const ENGINE_VERSION = "bre470-calc/1-unverified";
export const ENGINE_SOURCE_SHA256 = "cc8a2fc32f640101667157a3640618c1f65e8f9916b78fc853439a99ebd34387";

export const SCREEN_VERSION = "design-screening/1";
export const SCREEN_SOURCE_SHA256 = "33b45d6c445ee27c7481bc8301986d43df0bf7dc73ca96ecdcc825a386332993";
