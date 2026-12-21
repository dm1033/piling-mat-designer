import { defineConfig, mergeConfig } from "vitest/config";
import config from "./vitest.config";

const url = new URL(
  process.env.TEST_DATABASE_URL || "mysql://localhost/missing"
);
if (
  url.protocol !== "mysql:" ||
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  !url.pathname.endsWith("_test") ||
  url.search ||
  url.hash
) {
  throw new Error(
    "Provide TEST_DATABASE_URL for a disposable local database ending in _test"
  );
}

export default mergeConfig(
  { ...config, test: { ...config.test, include: [] } },
  defineConfig({
    test: {
      include: process.env.BRE470_LOCAL_REHEARSAL
        ? ["integration/review.browser.ts"]
        : ["integration/**/*.test.ts"],
      fileParallelism: false,
      testTimeout: 30000,
      env: {
        DATABASE_URL: url.toString(),
        STRIPE_MODE: "test",
        AUTH_PROVIDER: "oidc",
        PUBLIC_ORIGIN: "http://127.0.0.1:3000",
        OWNER_EMAIL: "owner@example.test",
        BUILT_IN_FORGE_API_URL: "",
        BUILT_IN_FORGE_API_KEY: "",
        SMTP_HOST: "",
        EMAIL_FROM: "mail@example.test",
        EMAIL_BCC: "",
        ANALYTICS_ENABLED: "1",
        S3_BUCKET: "",
      },
    },
  })
);
