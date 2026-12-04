import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * ROADMAP.md from this repository, for when the fleet map has not ingested its
 * goals. It ships with the build (next.config.ts, outputFileTracingIncludes).
 * Unreadable is null: the page then shows the map as it is.
 */
export function readRoadmapMd(): string | null {
  try {
    return readFileSync(join(process.cwd(), "ROADMAP.md"), "utf8");
  } catch {
    return null;
  }
}
