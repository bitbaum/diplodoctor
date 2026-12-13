import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { SECURITY_HEADERS } from "./lib/security";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/**
 * The commit this build was made from, a fallback for /api/health when no
 * .build-ref was written (scripts/record-build-ref.sh). Git HEAD comes first:
 * on Gitea Actions GITHUB_SHA is the runner's own repo, not this one. Anything
 * else is reported as unknown, never guessed.
 */
function buildCommit(): string {
  try {
    const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    if (head) return head;
  } catch {
    // not a git checkout
  }
  return process.env.GITHUB_SHA ?? "";
}

const nextConfig: NextConfig = {
  // The box's launch.sh starts the standalone server.js.
  output: "standalone",
  // The roadmap page reads ROADMAP.md at run time when the fleet map lacks its goals.
  outputFileTracingIncludes: {
    "/[locale]/roadmap": ["./ROADMAP.md"],
    // The substance pages find their files at run time.
    "/*": ["./content/substances/*.json"],
  },
  reactStrictMode: true,
  // Nothing to gain from telling the internet which framework this is.
  poweredByHeader: false,
  env: { BUILD_COMMIT: buildCommit() },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // Nothing an API answers — a session, a setting, a model's reply — may
      // sit in a shared cache.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default withNextIntl(nextConfig);
