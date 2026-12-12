/**
 * Parkability and CivicSignal: filter rules, bilingual share text and the
 * starting point for a manual submission.
 */
import { fmtDate } from "../format";
import { placeById } from "../seed";
import { ISSUE_CATEGORIES, PRIORITIES } from "../types";
import type { CivicIssue, IssueCategory, Observation, Priority, Status } from "../types";

/* ------------------------------------------------------------------ */
/* Parkability                                                         */
/* ------------------------------------------------------------------ */

export type ComfortFilter = "shaded" | "seating" | "water" | "smooth" | "clear" | "stroller";

export const COMFORT_FILTERS: { id: ComfortFilter; label: string; hint: string }[] = [
  { id: "shaded", label: "More shaded", hint: "Notes that mention good shade" },
  { id: "seating", label: "Seating", hint: "Notes with seating" },
  { id: "water", label: "Water", hint: "Notes where drinking water is available" },
  { id: "smooth", label: "Smoother path", hint: "Notes with a smooth surface and no steps" },
  { id: "clear", label: "Fewer obstacles", hint: "Notes where the path is clear" },
  { id: "stroller", label: "Stroller guidance", hint: "Smooth, roomy and step-free, by community report" },
];

/**
 * Guidance for a stroller, assembled from what neighbours reported. Not a
 * certification. It takes a smooth surface, no steps and a roomy path to say
 * "yes"; two of the three is "partly".
 */
export function strollerSignal(o: Observation): "yes" | "partly" | "no" {
  if (o.obstruction === "significant") return "no";
  const score = Number(o.surface === "smooth") + Number(o.steps === "none") + Number(o.width === "roomy");
  if (score === 3) return "yes";
  return score === 2 ? "partly" : "no";
}

export function observationMatches(o: Observation, filter: ComfortFilter): boolean {
  switch (filter) {
    case "shaded":
      return o.shade === "high";
    case "seating":
      return o.seating === "available" || o.seating === "limited";
    case "water":
      return o.water === "available";
    case "smooth":
      return o.surface === "smooth" && (o.steps === "none" || o.steps === "low");
    case "clear":
      return o.obstruction === "none";
    case "stroller":
      return strollerSignal(o) !== "no";
  }
}

/** Short, positive highlights shown as chips on a note. */
export function comfortTags(o: Observation): string[] {
  const tags: string[] = [];
  if (o.shade === "high") tags.push("Well shaded");
  if (o.seating === "available") tags.push("Seating");
  if (o.water === "available") tags.push("Drinking water");
  if (o.surface === "smooth") tags.push("Smooth path");
  if (o.steps === "none") tags.push("Step-free");
  if (strollerSignal(o) === "yes") tags.push("Stroller-friendly signal");
  return tags;
}

export const DISCLAIMER_OBSERVATIONS =
  "Community observations, not an accessibility or safety certification. Conditions can change.";

/* ------------------------------------------------------------------ */
/* CivicSignal                                                         */
/* ------------------------------------------------------------------ */

export const DISCLAIMER_ISSUES =
  "This creates a community report. It does not file an official municipal complaint.";

/** Next actions a reporter can pick. Each has a pre-written Marathi line. */
export const SUGGESTED_ACTIONS: { en: string; mr: string }[] = [
  { en: "Add a bin and a pickup round here", mr: "येथे कचरापेटी आणि एक उचलणी फेरा जोडा" },
  { en: "Ask the garden team to inspect and repair", mr: "बाग व्यवस्थापन टीमला तपासून दुरुस्ती करण्यास सांगा" },
  { en: "Clear the blocked path", mr: "अडवलेला रस्ता साफ करा" },
  { en: "Check the light fitting in the evening", mr: "संध्याकाळी दिव्याचे फिटिंग तपासा" },
  { en: "Report a leaking tap or blocked drain to the maintenance team", mr: "गळणारा नळ किंवा चोखळलेला गटार देखभाल टीमला सांगा" },
  { en: "Add a temporary ramp or clear the edge", mr: "तात्पुरता रँप जोडा किंवा कड साफ करा" },
  { en: "Bring it up at the next community walk", mr: "पुढील सामुदायिक फेरात हा मुद्दा मांडा" },
  { en: "Share it with the local residents' circle", mr: "स्थानिक रहिवासी गटासोबत हे शेअर करा" },
];

export const CATEGORY_MR: Record<IssueCategory, string> = {
  litter: "कचरा किंवा घाणमळ",
  damage: "खराब झालेली बेंच किंवा उपकरणे",
  blocked_path: "अडवलेला रस्ता",
  lighting: "प्रकाशाचा प्रश्न",
  water_sanitation: "पाणी / स्वच्छतेचा प्रश्न",
  access: "प्रवेशातील अडचण",
  other: "इतर",
};

export const PRIORITY_MR: Record<Priority, string> = {
  low: "कमी",
  medium: "मध्यम",
  high: "जास्त",
};

export const STATUS_MR: Partial<Record<Status, string>> = {
  community_submitted: "सामुदायाने सादर केले",
  active: "सक्रिय",
  resolved: "निकाली",
  needs_review: "पुनरावलोकन आवश्यक",
};

const NOTICE_MR = "हा सामुदायिक अहवाल आहे. यामुळे नगरपालिकेकडे अधिकृत तक्रार दाखल होत नाही.";

const label = <T extends string>(id: T, options: readonly { id: T; label: string }[]): string =>
  options.find((o) => o.id === id)?.label ?? id;

/** English share text, built from the confirmed fields. */
export function shareTextEN(issue: CivicIssue, statusLabel: string): string {
  return [
    "CommonGround community report",
    `What: ${issue.title}`,
    `Category: ${label(issue.category, ISSUE_CATEGORIES)}`,
    `Community priority: ${label(issue.priority, PRIORITIES)}`,
    `Where: ${placeById(issue.placeId)?.name ?? "Around the park"} (Kamala Nehru Park area)`,
    `Noticed: ${fmtDate(issue.date)}`,
    `What we saw: ${issue.evidence}`,
    `Suggested next action: ${issue.action}`,
    `Status: ${statusLabel}`,
    "Community report, not an official municipal complaint.",
  ].join("\n");
}

/**
 * Marathi share text. The fixed parts are pre-written translations. What the
 * reporter typed stays in English, so this must always be labelled a template.
 */
export function shareTextMR(issue: CivicIssue, statusLabel: string): string {
  const actionMr = SUGGESTED_ACTIONS.find((a) => a.en === issue.action)?.mr ?? issue.action;
  return [
    "CommonGround सामुदायिक अहवाल",
    `श्रेणी: ${CATEGORY_MR[issue.category]}`,
    `सामुदायिक प्राधान्य: ${PRIORITY_MR[issue.priority]}`,
    `ठिकाण: ${placeById(issue.placeId)?.name ?? "उद्यानाजवळ"} (Kamala Nehru Park परिसर)`,
    `सुचवलेले पुढील टप्पा: ${actionMr}`,
    `स्थिती: ${STATUS_MR[issue.status as Status] ?? statusLabel}`,
    `तपशील (इंग्रजीत): ${issue.evidence}`,
    NOTICE_MR,
  ].join("\n");
}

/* ------------------------------------------------------------------ */
/* Starting points for a manual submission                            */
/* ------------------------------------------------------------------ */

/** All the structured fields start at "Not sure": nothing is guessed for the reporter. */
export function blankObservation(): Omit<Observation, "id" | "createdAt" | "source" | "status" | "author" | "date"> {
  return {
    placeId: "",
    surface: "unknown",
    steps: "unknown",
    width: "unknown",
    seating: "unknown",
    shade: "unknown",
    water: "unknown",
    toilets: "unknown",
    obstruction: "unknown",
    notes: "",
  };
}

export function blankIssue(): Omit<CivicIssue, "id" | "createdAt" | "source" | "status" | "author" | "date"> {
  return { category: "other", priority: "low", placeId: "", title: "", evidence: "", action: SUGGESTED_ACTIONS[7].en };
}
