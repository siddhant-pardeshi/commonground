import { NextRequest } from "next/server";
import { UNCONFIGURED_MESSAGE, extractRequestSchema } from "@/lib/ai/schemas";
import { analyze, callerKey, rateLimit, readAiConfig } from "@/server/ai";

/** A compressed photo is a few hundred kilobytes; this leaves room for the text fields. */
const MAX_BODY_BYTES = 6_000_000;

/**
 * POST /api/ai/extract
 * Turns a typed description, a transcript or a photo into a draft a person
 * still has to review. Says plainly when AI is not configured.
 */
export async function POST(request: NextRequest) {
  const limit = rateLimit(callerKey(request.headers.get("x-forwarded-for")?.split(",")[0]));
  if (!limit.ok) {
    return Response.json(
      { status: "failed", message: "Too many requests in a minute. Wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  }

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return Response.json({ status: "failed", message: "That photo is too large to analyse. Complete the fields manually." }, { status: 413 });
  }

  const config = readAiConfig();
  if (!config.configured) return Response.json({ status: "unconfigured", message: UNCONFIGURED_MESSAGE });

  const body: unknown = await request.json().catch(() => null);
  const input = extractRequestSchema.safeParse(body);
  if (!input.success) {
    return Response.json({ status: "failed", message: "That request was too large or not in the expected shape. Complete the fields manually." }, { status: 400 });
  }

  const outcome = await analyze(config, input.data);
  return Response.json(outcome, { status: outcome.status === "failed" ? 502 : 200 });
}
