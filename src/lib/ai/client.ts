/**
 * Browser side of AI-assisted structuring. Talks only to this app's own API
 * route, which keeps the key on the server, and checks every answer before
 * the form shows it.
 */
import { z } from "zod";
import { extractResponseSchema, type ExtractInput, type ExtractOutcome } from "./schemas";

const healthSchema = z.object({
  ok: z.literal(true),
  ai: z.object({ configured: z.boolean(), reason: z.string() }),
});

export interface AiStatus {
  /** False whenever structuring will not run, for any reason. */
  configured: boolean;
  reason: string;
}

async function fetchJson(url: string, init: RequestInit, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      // A failed outcome arrives with an error status so the message still gets through.
      if (extractResponseSchema.safeParse(body).success) return body;
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Whether the server can structure text with AI right now. */
export async function fetchAiStatus(): Promise<AiStatus> {
  try {
    const health = healthSchema.safeParse(await fetchJson("/api/health", {}, 6000));
    if (health.success) return health.data.ai;
  } catch {
    // Reported below as "not configured": the form must still work by hand.
  }
  return { configured: false, reason: "The server could not be reached." };
}

/** Asks for a draft. Never throws: every problem comes back as a plain message. */
export async function requestAnalysis(input: ExtractInput): Promise<ExtractOutcome> {
  try {
    const data = await fetchJson(
      "/api/ai/extract",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) },
      30_000,
    );
    const parsed = extractResponseSchema.safeParse(data);
    if (parsed.success) return parsed.data;
    return { status: "failed", message: "The AI service answered in an unexpected shape. Complete the fields manually." };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return {
      status: "failed",
      message: aborted ? "The AI service took too long. Complete the fields manually." : "The AI service could not be reached. Complete the fields manually.",
    };
  }
}
