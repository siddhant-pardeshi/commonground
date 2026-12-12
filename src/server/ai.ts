import "server-only";
/**
 * The AI provider adapter. Only this file talks to a model, and only ever from
 * the server: the key, the endpoint and the model name come from the
 * environment and are never sent to the browser.
 *
 * If anything is missing or fails, the caller gets a plain reason and the form
 * stays fillable by hand. Nothing here invents a result to fill the gap.
 */
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  SYSTEM_PROMPTS,
  issueAnalysisSchema,
  observationAnalysisSchema,
  parseJsonAnswer,
  type AnalysisResult,
  type ExtractInput,
  type ExtractOutcome,
} from "../lib/ai/schemas";

/** The production chat-completions endpoint in Z.AI's published API reference. */
const DOCUMENTED_ENDPOINT = "https://api.z.ai/api/paas/v4/chat/completions";
const REQUEST_TIMEOUT_MS = 25_000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_PER_WINDOW = 8;
const RATE_MAX_KEYS = 5_000;

export interface AiConfig {
  configured: boolean;
  /** Why it is off, in one sentence. Safe to show. */
  reason: string;
  endpoint: string;
  key: string;
  model: string;
  /** Needed before a photo is sent for analysis. */
  visionModel: string;
}

/** Reads the AI settings. The model is never guessed: it has to be named. */
export function readAiConfig(env: Record<string, string | undefined> = process.env): AiConfig {
  const endpoint = env.ZAI_API_URL?.trim() || DOCUMENTED_ENDPOINT;
  const key = env.ZAI_API_KEY?.trim() || "";
  const model = env.ZAI_MODEL?.trim() || "";
  const visionModel = env.ZAI_VISION_MODEL?.trim() || "";
  if (!key) return { configured: false, reason: "ZAI_API_KEY is not set.", endpoint, key, model, visionModel };
  if (!model) return { configured: false, reason: "ZAI_MODEL is not set.", endpoint, key, model, visionModel };
  return { configured: true, reason: "", endpoint, key, model, visionModel };
}

/* ------------------------------------------------------------------ */
/* Outbound address check                                              */
/* ------------------------------------------------------------------ */

function isReservedIPv4(address: string): boolean {
  const [a, b] = address.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 88 || b === 168)) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0) ||
    a >= 224
  );
}

/** The eight 16-bit groups of an IPv6 address, or null if it cannot be read. */
function ipv6Groups(value: string): number[] | null {
  const halves = value.split("::");
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const gap = 8 - head.length - tail.length;
  if (halves.length > 2 || gap < 0 || (halves.length === 1 && gap !== 0) || (halves.length === 2 && gap < 1)) return null;
  const groups = [...head, ...new Array<string>(gap).fill("0"), ...tail].map((group) => Number.parseInt(group, 16));
  return groups.length === 8 && groups.every((group) => group >= 0 && group <= 0xffff) ? groups : null;
}

/**
 * Fails closed: anything that is not ordinary global unicast is refused.
 * That covers loopback, unspecified, unique-local, link-local, multicast,
 * IPv4-mapped and IPv4-compatible forms, NAT64, Teredo, 6to4 and the
 * documentation ranges.
 */
function isReservedIPv6(address: string): boolean {
  const groups = ipv6Groups(address.toLowerCase().split("%")[0]);
  if (!groups) return true;
  const zeroThrough = (upto: number) => groups.slice(0, upto).every((group) => group === 0);
  // ::ffff:a.b.c.d carries an IPv4 address: judge it by that address.
  if (zeroThrough(5) && groups[5] === 0xffff) {
    const high = groups[6];
    const low = groups[7];
    return isReservedIPv4(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }
  // Only 2000::/3 is global unicast, and four ranges inside it are special.
  if ((groups[0] & 0xe000) !== 0x2000) return true;
  return groups[0] === 0x2001 ? groups[1] === 0 || groups[1] === 0xdb8 : groups[0] === 0x2002 || groups[0] === 0x3fff;
}

/**
 * Accepts only an http(s) URL whose host is a public address. Loopback,
 * private, link-local and reserved ranges are refused both as written and
 * after the name is resolved, so a misconfigured endpoint cannot be used to
 * reach the machine or the network the server runs on.
 */
export async function assertPublicHttpUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("The AI endpoint is not a valid URL.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("The AI endpoint must use http or https.");
  }
  if (url.username || url.password) {
    throw new Error("The AI endpoint must not carry credentials.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "metadata.google.internal") {
    throw new Error("The AI endpoint must be a public host.");
  }
  const literalVersion = isIP(host);
  if (literalVersion === 4 && isReservedIPv4(host)) throw new Error("The AI endpoint must be a public host.");
  if (literalVersion === 6 && isReservedIPv6(host)) throw new Error("The AI endpoint must be a public host.");
  if (!literalVersion) {
    const resolved = await lookup(host, { all: true, verbatim: true });
    if (!resolved.length || resolved.some((entry) => (entry.family === 6 ? isReservedIPv6(entry.address) : isReservedIPv4(entry.address)))) {
      throw new Error("The AI endpoint must resolve to a public host.");
    }
  }
  return url;
}

/* ------------------------------------------------------------------ */
/* Rate limit                                                          */
/* ------------------------------------------------------------------ */

const hits = new Map<string, number[]>();

/** A fixed window per caller: at most eight requests a minute, plus a hard cap on tracked callers. */
export function rateLimit(key: string, now: number = Date.now()): { ok: boolean; retryAfterSec: number } {
  if (hits.size > RATE_MAX_KEYS && !hits.has(key)) {
    for (const [k, times] of hits) if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(k);
  }
  const recent = (hits.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_PER_WINDOW) {
    hits.set(key, recent);
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((recent[0] + RATE_WINDOW_MS - now) / 1000)) };
  }
  hits.set(key, [...recent, now]);
  return { ok: true, retryAfterSec: 0 };
}

/** A caller key that does not keep the address itself. */
export function callerKey(address: string | null | undefined): string {
  return createHash("sha256").update(address?.trim().slice(0, 64) || "unknown").digest("hex").slice(0, 24);
}

/* ------------------------------------------------------------------ */
/* The model call                                                      */
/* ------------------------------------------------------------------ */

type MessageBlock = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };

async function callModel(config: AiConfig, input: ExtractInput, useImage: boolean): Promise<{ content: string; model: string }> {
  const endpoint = await assertPublicHttpUrl(config.endpoint);
  const model = useImage ? config.visionModel : config.model;
  const description = [input.text, input.transcript].filter(Boolean).join("\n\n");
  const content: string | MessageBlock[] = useImage
    ? [{ type: "image_url", image_url: { url: input.image as string } }, { type: "text", text: description || "Describe the conditions shown in this photo." }]
    : description;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: globalThis.Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.key}` },
      // JSON output mode is documented for text models only, so it is left off for photos.
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPTS[input.kind] },
          { role: "user", content },
        ],
        temperature: 0.2,
        stream: false,
        ...(useImage ? {} : { response_format: { type: "json_object" } }),
      }),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    throw new Error(aborted ? "The model took too long to answer." : "The model service could not be reached.");
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw new Error(`The model service answered ${response.status}.`);
  const body: unknown = await response.json().catch(() => null);
  const text = (body as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("The model returned no text.");
  return { content: text, model };
}

/** Runs the structuring request. Every failure becomes an honest `failed` outcome. */
export async function analyze(config: AiConfig, input: ExtractInput): Promise<ExtractOutcome> {
  if (!config.configured) return { status: "unconfigured", message: "AI analysis is not configured in this demo. You can complete the suggested fields manually." };
  if (!input.text && !input.transcript && !input.image) {
    return { status: "failed", message: "Add a description, a transcript or a photo first, then try again." };
  }
  const useImage = Boolean(input.image && config.visionModel);
  try {
    const { content, model } = await callModel(config, input, useImage);
    const parsed = parseJsonAnswer(content);
    const checked = (input.kind === "observation" ? observationAnalysisSchema : issueAnalysisSchema).safeParse(parsed);
    if (!checked.success) return { status: "failed", message: "The model's answer did not fit the form. Complete the fields manually." };
    const result: AnalysisResult =
      input.kind === "observation"
        ? { kind: "observation", fields: observationAnalysisSchema.parse(checked.data) }
        : { kind: "issue", fields: issueAnalysisSchema.parse(checked.data) };
    return { status: "ok", result, model, imageReviewed: useImage };
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : "The model service could not be reached.";
    return { status: "failed", message: `${message} Complete the fields manually.` };
  }
}
