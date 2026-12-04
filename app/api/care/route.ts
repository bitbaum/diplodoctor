import { CareRequestSchema } from "@/lib/care";
import { searchCare } from "@/lib/care-server";
import { callerKey, limits, tooMany } from "@/lib/limits";

/**
 * POST /api/care: places near a position or a postcode/city. A POST so the
 * position never sits in a URL (and so in an access log). The body is read,
 * rounded, used and dropped; only a count is logged.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });
  }
  const parsed = CareRequestSchema.safeParse(body);
  if (!parsed.success)
    return Response.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });

  const allowed = limits.care.check(callerKey(request.headers, "care"));
  if (!allowed.allowed) return tooMany(allowed);

  const outcome = await searchCare(parsed.data, { signal: request.signal });
  if (!outcome.ok) {
    return Response.json(
      outcome.error === "unavailable"
        ? { error: outcome.error, fallback: outcome.fallback }
        : { error: outcome.error },
      { status: outcome.error === "not_found" ? 404 : 502, headers: NO_STORE },
    );
  }
  console.warn(`[care] ${outcome.result.places.length} places${outcome.cached ? " (cached)" : ""}`);
  return Response.json(outcome.result, { headers: NO_STORE });
}
