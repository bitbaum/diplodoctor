import { callerKey, limits, tooMany } from "@/lib/limits";
import { SymptomRequestSchema, checkSymptom, type SymptomError } from "@/lib/symptom";

/**
 * POST /api/symptom — a symptom in the person's own (redacted) words, read
 * into a structure and triaged. Thin, like /api/ask: validation is the zod
 * schema, the call is ai-kit's, the limit is limitkit's. The words and the
 * reading are not stored or logged, only which link served it.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUS: Record<SymptomError, number> = {
  not_configured: 503,
  busy: 503,
  bad_own_model: 400,
  unreadable: 502,
};

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const parsed = SymptomRequestSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });

  const own = parsed.data.byok !== undefined && parsed.data.byok !== null;
  const allowed = (own ? limits.askOwn : limits.askFree).check(
    callerKey(request.headers, own ? "symptom-own" : "symptom"),
  );
  if (!allowed.allowed) return tooMany(allowed);

  const outcome = await checkSymptom(parsed.data, { env: process.env, signal: request.signal });
  if (!outcome.ok)
    return Response.json({ error: outcome.error }, { status: STATUS[outcome.error] });
  console.warn(`[symptom] served by ${outcome.servedBy}${outcome.ownModel ? " (own key)" : ""}`);
  return Response.json({ reading: outcome.reading, ownModel: outcome.ownModel });
}
