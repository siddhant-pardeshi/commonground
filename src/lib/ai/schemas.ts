/**
 * Shapes that cross the wire for AI-assisted structuring. The server validates
 * what the model returns with these before it goes anywhere, and the client
 * validates what the server returns. Shared by both sides on purpose.
 */
import { z } from "zod";
import { SUGGESTED_ACTIONS } from "../logic/signal";

const SURFACES = ["smooth", "uneven", "gravel", "unknown"] as const;
const STEP_LEVELS = ["none", "low", "several", "unknown"] as const;
const WIDTHS = ["roomy", "narrow", "unknown"] as const;
const SEATING = ["available", "limited", "none", "unknown"] as const;
const SHADE = ["high", "some", "low", "unknown"] as const;
const YES_NO = ["available", "unavailable", "unknown"] as const;
const OBSTRUCTIONS = ["none", "temporary", "significant", "unknown"] as const;
const CATEGORIES = ["litter", "damage", "blocked_path", "lighting", "water_sanitation", "access", "other"] as const;
const PRIORITIES = ["low", "medium", "high"] as const;
const ACTIONS = SUGGESTED_ACTIONS.map((a) => a.en) as [string, ...string[]];

/** What a model may say about a comfort or access note. "unknown" whenever it was not told. */
export const observationAnalysisSchema = z.object({
  place: z.string().max(80),
  surface: z.enum(SURFACES),
  steps: z.enum(STEP_LEVELS),
  width: z.enum(WIDTHS),
  seating: z.enum(SEATING),
  shade: z.enum(SHADE),
  water: z.enum(YES_NO),
  toilets: z.enum(YES_NO),
  obstruction: z.enum(OBSTRUCTIONS),
  notes: z.string().max(400),
  confidence: z.number().min(0).max(1),
});

/** What a model may draft for a public-space issue. */
export const issueAnalysisSchema = z.object({
  place: z.string().max(80),
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES),
  title: z.string().max(80),
  evidence: z.string().max(600),
  action: z.enum(ACTIONS),
  confidence: z.number().min(0).max(1),
});

export type ObservationAnalysis = z.infer<typeof observationAnalysisSchema>;
export type IssueAnalysis = z.infer<typeof issueAnalysisSchema>;

export const extractRequestSchema = z.object({
  kind: z.enum(["observation", "issue"]),
  /** What the person typed. */
  text: z.string().trim().max(4000).default(""),
  /** A voice note they pasted in as text. */
  transcript: z.string().trim().max(6000).default(""),
  /** An optional photo, as a data URL produced on the device. */
  image: z
    .string()
    .max(5_500_000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
    .optional(),
});

export type ExtractInput = z.infer<typeof extractRequestSchema>;

const analysisResult = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("observation"), fields: observationAnalysisSchema }),
  z.object({ kind: z.literal("issue"), fields: issueAnalysisSchema }),
]);

/**
 * `unconfigured`: no key is set, so nothing was attempted.
 * `failed`: something was attempted and did not work out.
 * `ok`: a validated draft that still needs a person's review.
 */
export const extractResponseSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("unconfigured"), message: z.string() }),
  z.object({ status: z.literal("failed"), message: z.string() }),
  z.object({
    status: z.literal("ok"),
    result: analysisResult,
    model: z.string(),
    /** False when a photo was sent but no vision model is configured. */
    imageReviewed: z.boolean(),
  }),
]);

export type ExtractOutcome = z.infer<typeof extractResponseSchema>;
export type AnalysisResult = z.infer<typeof analysisResult>;

export const UNCONFIGURED_MESSAGE =
  "AI analysis is not configured in this demo. You can complete the suggested fields manually.";

/**
 * Strips the fences models like to add, then parses. Returns null for anything
 * that is not one JSON object: an array, a bare value or plain prose.
 */
export function parseJsonAnswer(content: string): unknown {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const oneObject = (value: unknown): unknown => (value !== null && typeof value === "object" && !Array.isArray(value) ? value : null);
  try {
    return oneObject(JSON.parse(trimmed));
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      return oneObject(JSON.parse(trimmed.slice(start, end + 1)));
    } catch {
      return null;
    }
  }
}

export const SYSTEM_PROMPTS = {
  observation: [
    "You structure a short accessibility or comfort observation about a public park into JSON.",
    "Use only what the person wrote or said. If something is not stated, use the string \"unknown\".",
    "Never call a place safe, accessible or certified. Report conditions as described.",
    "Reply with one JSON object and nothing else, with exactly these keys:",
    '{"place": string (the entrance, path or area they mention, or ""), "surface": "smooth" | "uneven" | "gravel" | "unknown", "steps": "none" | "low" | "several" | "unknown", "width": "roomy" | "narrow" | "unknown", "seating": "available" | "limited" | "none" | "unknown", "shade": "high" | "some" | "low" | "unknown", "water": "available" | "unavailable" | "unknown", "toilets": "available" | "unavailable" | "unknown", "obstruction": "none" | "temporary" | "significant" | "unknown", "notes": string (one or two plain sentences, only stated facts), "confidence": number from 0 to 1}',
  ].join("\n"),
  issue: [
    "You structure a short report about a public-space issue into JSON.",
    "Use only what the person wrote or said. Describe what was seen without blaming any person or authority.",
    "\"priority\" is community priority, low to high. It is never an emergency classification.",
    "Reply with one JSON object and nothing else, with exactly these keys:",
    `{"place": string (the area they mention, or ""), "category": one of ${CATEGORIES.join(" | ")}, "priority": "low" | "medium" | "high", "title": string (at most 80 characters), "evidence": string (what was seen, in neutral words), "action": exactly one of ${JSON.stringify(ACTIONS)}, "confidence": number from 0 to 1}`,
  ].join("\n"),
} as const;
