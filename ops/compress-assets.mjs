// Prepare public, fingerprinted Vite bundles once per build. API, document
// and customer responses never share this cache or compression path.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { join } from "node:path";

const dir = "dist/public/assets";
for (const name of readdirSync(dir)) {
  if (!/\.(?:js|css)$/.test(name)) continue;
  const file = join(dir, name);
  const data = readFileSync(file);
  if (data.length < 1024) continue;
  writeFileSync(
    file + ".br",
    brotliCompressSync(data, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 9 },
    })
  );
  writeFileSync(file + ".gz", gzipSync(data, { level: 9 }));
}
