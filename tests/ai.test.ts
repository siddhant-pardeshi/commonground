import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { extractRequestSchema, extractResponseSchema, parseJsonAnswer, UNCONFIGURED_MESSAGE, type ExtractInput } from "../src/lib/ai/schemas";
import { analyze, assertPublicHttpUrl, callerKey, rateLimit, readAiConfig, type AiConfig } from "../src/server/ai";

const KEY = "test-key-not-a-real-one";
/** A public literal address, so no name has to be looked up. */
const PUBLIC = "https://8.8.8.8/v1/chat/completions";
const OBSERVATION_ANSWER = {
  place: "East Lawn",
  surface: "smooth",
  steps: "none",
  width: "roomy",
  seating: "limited",
  shade: "high",
  water: "available",
  toilets: "unknown",
  obstruction: "none",
  notes: "A bench under the lone tree.",
  confidence: 0.9,
};
const BENCH: ExtractInput = { kind: "observation", text: "East Lawn bench, smooth, no steps.", transcript: "" };

function config(overrides: Partial<AiConfig> = {}): AiConfig {
  return { configured: true, reason: "", endpoint: PUBLIC, key: KEY, model: "model-a", visionModel: "", ...overrides };
}

function answerFrom(content: unknown): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { "content-type": "application/json" } });
}

/** Replaces the network for one test and records what would have been sent. */
function stubModel(t: TestContext, respond: () => Response) {
  const sent: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  t.mock.method(globalThis, "fetch", (url: string | URL, init: RequestInit) => {
    sent.push({
      url: String(url),
      headers: (init.headers ?? {}) as Record<string, string>,
      body: JSON.parse(String(init.body)) as Record<string, unknown>,
    });
    return Promise.resolve(respond());
  });
  return sent;
}

/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */

test("nothing is configured unless both a key and a model name are set", () => {
  assert.equal(readAiConfig({}).configured, false);
  assert.match(readAiConfig({}).reason, /ZAI_API_KEY/);
  assert.match(readAiConfig({ ZAI_API_KEY: KEY }).reason, /ZAI_MODEL/);
  const ready = readAiConfig({ ZAI_API_KEY: ` ${KEY} `, ZAI_MODEL: " glm-x ", ZAI_VISION_MODEL: " glm-vision" });
  assert.equal(ready.configured, true);
  assert.equal(ready.key, KEY);
  assert.equal(ready.model, "glm-x", "the model is named by the environment, never guessed");
  assert.equal(ready.visionModel, "glm-vision");
  assert.match(readAiConfig({ ZAI_API_KEY: KEY, ZAI_MODEL: "m", ZAI_API_URL: " https://example.invalid/v1 " }).endpoint, /example\.invalid/);
});

/* ------------------------------------------------------------------ */
/* Outbound address check                                              */
/* ------------------------------------------------------------------ */

test("the outbound address check refuses loopback, private, link-local and reserved targets", async () => {
  const refused = [
    "http://localhost:4000/v1",
    "http://api.localhost/v1",
    "http://127.0.0.1/",
    "http://127.0.0.1:8080/v1/chat/completions",
    "http://2130706433/",
    "http://0x7f.0.0.1/",
    "http://0.0.0.0/",
    "http://10.0.0.5/",
    "http://172.16.0.1/",
    "http://192.168.1.2/",
    "http://192.88.99.1/",
    "http://169.254.169.254/latest/meta-data",
    "http://100.64.0.1/",
    "http://198.51.100.7/",
    "http://203.0.113.7/",
    "http://224.0.0.1/",
    "http://[::]/",
    "http://[::1]:8080/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:7f00:1]/",
    "http://[::127.0.0.1]/",
    "http://[::7f00:1]/",
    "http://[fc00::1]/",
    "http://[fd12:3456:789a::1]/",
    "http://[fe80::1]/",
    "http://[ff02::1]/",
    "http://[64:ff9b::7f00:1]/",
    "http://[2001:db8::1]/",
    "http://[2001::4136:e378:8000:63bf:3fff:fdd2]/",
    "http://[2002:7f00:1::]/",
    "http://[3fff::1]/",
    "http://printer.local/",
    "http://metadata.google.internal/computeMetadata/v1/",
    "ftp://8.8.8.8/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "https://user:pass@8.8.8.8/",
    "not a url",
    "",
  ];
  for (const url of refused) {
    await assert.rejects(() => assertPublicHttpUrl(url), /AI endpoint/, url);
  }
  assert.equal((await assertPublicHttpUrl("https://8.8.8.8/path?q=1")).protocol, "https:");
  assert.equal((await assertPublicHttpUrl("http://1.1.1.1/")).hostname, "1.1.1.1");
  assert.equal((await assertPublicHttpUrl("http://[2606:4700:4700::1111]/")).hostname, "[2606:4700:4700::1111]");
});

/* ------------------------------------------------------------------ */
/* Rate limit                                                          */
/* ------------------------------------------------------------------ */

test("the rate limit is eight a minute per caller, and recovers", () => {
  const start = 1_000_000;
  for (let i = 1; i <= 8; i += 1) {
    assert.deepEqual(rateLimit("caller-a", start + i), { ok: true, retryAfterSec: 0 }, `request ${i}`);
  }
  const ninth = rateLimit("caller-a", start + 9);
  assert.equal(ninth.ok, false);
  assert.equal(ninth.retryAfterSec, 60);
  assert.equal(rateLimit("caller-b", start + 9).ok, true, "another caller has their own window");
  assert.equal(rateLimit("caller-a", start + 30_000).ok, false, "still inside the minute");
  assert.equal(rateLimit("caller-a", start + 60_001).ok, true, "the window has passed");
});

test("a caller is known by a hash, never by its address", () => {
  assert.match(callerKey("203.0.113.9"), /^[0-9a-f]{24}$/);
  assert.ok(!callerKey("203.0.113.9").includes("203"));
  assert.notEqual(callerKey("203.0.113.9"), callerKey("203.0.113.10"));
  assert.equal(callerKey(null), callerKey(undefined));
});

/* ------------------------------------------------------------------ */
/* The model call                                                      */
/* ------------------------------------------------------------------ */

test("with no key configured nothing is sent anywhere", async (t) => {
  const sent = stubModel(t, () => answerFrom("{}"));
  const outcome = await analyze(config({ configured: false, reason: "ZAI_API_KEY is not set." }), BENCH);
  assert.deepEqual(outcome, { status: "unconfigured", message: UNCONFIGURED_MESSAGE });
  assert.equal(sent.length, 0);
});

test("a private endpoint is refused before any request is made", async (t) => {
  const sent = stubModel(t, () => answerFrom("{}"));
  const outcome = await analyze(config({ endpoint: "http://127.0.0.1:8080/v1/chat/completions" }), BENCH);
  assert.equal(outcome.status, "failed");
  assert.match(outcome.message, /public host/);
  assert.match(outcome.message, /Complete the fields manually/);
  assert.equal(sent.length, 0);
});

test("an empty request fails without calling the model", async (t) => {
  const sent = stubModel(t, () => answerFrom("{}"));
  const outcome = await analyze(config(), { kind: "issue", text: "", transcript: "" });
  assert.equal(outcome.status, "failed");
  assert.equal(sent.length, 0);
});

test("a good answer is validated and returned for review", async (t) => {
  const sent = stubModel(t, () => answerFrom(`Sure! Here it is:\n\`\`\`json\n${JSON.stringify(OBSERVATION_ANSWER)}\n\`\`\``));
  const outcome = await analyze(config(), BENCH);
  assert.equal(outcome.status, "ok");
  if (outcome.status !== "ok") return;
  assert.equal(outcome.result.kind, "observation");
  if (outcome.result.kind === "observation") assert.equal(outcome.result.fields.shade, "high");
  assert.equal(outcome.model, "model-a");
  assert.equal(outcome.imageReviewed, false);

  const request = sent[0];
  assert.equal(request?.url, PUBLIC);
  assert.equal(request?.headers.Authorization, `Bearer ${KEY}`);
  assert.equal(request?.body.model, "model-a");
  assert.equal(request?.body.stream, false);
  assert.deepEqual(request?.body.response_format, { type: "json_object" });
  const messages = request?.body.messages as { role: string; content: unknown }[];
  assert.equal(messages[0]?.role, "system");
  assert.equal(messages[1]?.content, BENCH.text, "only the person's own text is sent");
});

test("an answer that does not fit the form is rejected, never patched", async (t) => {
  stubModel(t, () => answerFrom(JSON.stringify({ ...OBSERVATION_ANSWER, surface: "polished marble" })));
  const outcome = await analyze(config(), BENCH);
  assert.equal(outcome.status, "failed");
  if (outcome.status === "failed") assert.match(outcome.message, /did not fit the form/);
});

test("prose instead of JSON is a failure, not a guess", async (t) => {
  stubModel(t, () => answerFrom("The bench is smooth and shaded!"));
  const outcome = await analyze(config(), BENCH);
  assert.equal(outcome.status, "failed");
});

test("a service error is reported as a failure", async (t) => {
  t.mock.method(globalThis, "fetch", () => Promise.resolve(new Response("nope", { status: 500 })));
  const outcome = await analyze(config(), BENCH);
  assert.equal(outcome.status, "failed");
  if (outcome.status === "failed") assert.match(outcome.message, /answered 500/);
});

test("a photo is only sent when a vision model is named", async (t) => {
  const input: ExtractInput = { ...BENCH, image: "data:image/jpeg;base64,AAAA" };
  const sent = stubModel(t, () => answerFrom(JSON.stringify(OBSERVATION_ANSWER)));
  const userContent = (request: (typeof sent)[number] | undefined) => (request?.body.messages as { content: unknown }[] | undefined)?.[1]?.content;

  const first = await analyze(config(), input);
  assert.equal(first.status, "ok");
  assert.equal(first.status === "ok" && first.imageReviewed, false);
  assert.equal(typeof userContent(sent[0]), "string", "without a vision model the photo is not sent");

  const second = await analyze(config({ visionModel: "glm-vision" }), input);
  assert.equal(second.status, "ok");
  assert.equal(second.status === "ok" && second.imageReviewed, true);
  const content = userContent(sent[1]) as { type: string }[];
  assert.equal(content[0]?.type, "image_url");
  assert.equal(sent[1]?.body.response_format, undefined, "JSON mode is documented for text models only");
});

/* ------------------------------------------------------------------ */
/* Wire schemas                                                        */
/* ------------------------------------------------------------------ */

test("the wire schemas reject anything malformed", () => {
  assert.equal(extractRequestSchema.safeParse({ kind: "observation" }).success, true, "text and transcript default to empty");
  assert.equal(extractRequestSchema.safeParse({ kind: "banana", text: "" }).success, false);
  assert.equal(extractRequestSchema.safeParse({ kind: "issue", text: "x".repeat(4001) }).success, false);
  assert.equal(extractRequestSchema.safeParse({ kind: "issue", text: "", image: "https://example.com/a.jpg" }).success, false, "only data URLs");
  assert.equal(extractRequestSchema.safeParse({ kind: "issue", text: "", image: "data:image/svg+xml;base64,AAAA" }).success, false, "only raster images");
  assert.equal(extractResponseSchema.safeParse({ status: "ok" }).success, false);
  assert.equal(extractResponseSchema.safeParse({ status: "unconfigured", message: "off" }).success, true);
  assert.equal(
    extractResponseSchema.safeParse({ status: "ok", result: { kind: "issue", fields: { title: "x" } }, model: "m", imageReviewed: false }).success,
    false,
  );
  assert.deepEqual(parseJsonAnswer("```json\n{\"a\":1}\n```"), { a: 1 });
  assert.deepEqual(parseJsonAnswer('Here: {"a":1} done'), { a: 1 });
  assert.equal(parseJsonAnswer("not json at all"), null);
  assert.equal(parseJsonAnswer("[1,2]"), null, "only one object counts");
});
