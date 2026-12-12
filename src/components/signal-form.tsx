"use client";
/**
 * Add a local signal: a comfort or access note, or a public-space issue.
 *
 * Step 1 takes whatever the person noticed. Step 2 shows the structured
 * fields, every one of them editable, whatever filled them in. Step 3
 * publishes. AI structuring is optional: when it is not configured the form
 * says so and nothing is guessed on the person's behalf.
 */
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { fetchAiStatus, requestAnalysis } from "@/lib/ai/client";
import { publishIssue, publishObservation, reviseIssue } from "@/lib/actions";
import { fmtDate, nowIso, todayInIndia, uid } from "@/lib/format";
import { blankIssue, blankObservation, shareTextEN, shareTextMR, SUGGESTED_ACTIONS } from "@/lib/logic/signal";
import { PLACES, placeById } from "@/lib/seed";
import { saveMedia, useStore } from "@/lib/store";
import {
  ISSUE_CATEGORIES,
  OBSTRUCTIONS,
  PATH_WIDTHS,
  PRIORITIES,
  SEATING,
  SHADE,
  STEP_LEVELS,
  SURFACES,
  YES_NO_UNKNOWN,
  type AIAnalysis,
  type Availability,
  type CivicIssue,
  type IssueCategory,
  type Obstruction,
  type PathWidth,
  type Priority,
  type ShadeLevel,
  type StepLevel,
  type Surface,
  type YesNoUnknown,
} from "@/lib/types";
import { Icon } from "./icons";
import { Notice } from "./page";
import {
  Button,
  ButtonLink,
  ChoiceGroup,
  Details,
  PhotoPicker,
  Stamp,
  Select,
  TextArea,
  TextInput,
  ViewSkeleton,
  useNow,
  useToast,
} from "./ui";

type Mode = "observation" | "issue";

type Origin = "manual" | "zai" | "sample";

interface Draft {
  placeId: string;
  text: string;
  transcript: string;
  photo?: string;
  // Comfort and access
  surface: Surface;
  steps: StepLevel;
  width: PathWidth;
  seating: Availability;
  shade: ShadeLevel;
  water: YesNoUnknown;
  toilets: YesNoUnknown;
  obstruction: Obstruction;
  notes: string;
  // Issue
  category: IssueCategory;
  priority: Priority;
  title: string;
  evidence: string;
  action: string;
  // Provenance
  origin: Origin;
  model?: string;
  confidence?: number;
  /** A photo was sent but no vision model is set, so it was not looked at. */
  imageIgnored: boolean;
}

const freshDraft = (): Draft => ({
  ...blankObservation(),
  ...blankIssue(),
  notes: "",
  placeId: "",
  text: "",
  transcript: "",
  origin: "manual",
  imageIgnored: false,
});

/** What the demo tour types in, and the already-reviewed analysis it can load. */
const TOUR_SCENARIO = {
  observation: {
    text: "East Lawn, by the lone tree. There's a bench under the tree with good shade in the afternoon. The grass path up to it is flat with no steps, and the drinking water tap is about a minute's walk away.",
    fields: {
      placeId: "east-lawn",
      surface: "smooth" as Surface,
      steps: "none" as StepLevel,
      width: "roomy" as PathWidth,
      seating: "limited" as Availability,
      shade: "high" as ShadeLevel,
      water: "available" as YesNoUnknown,
      toilets: "unknown" as YesNoUnknown,
      obstruction: "none" as Obstruction,
      notes: "A bench under the lone tree on the East Lawn. Flat approach with no steps, good afternoon shade, drinking water about a minute away.",
      confidence: 0.9,
    },
  },
  issue: {
    text: "Three black bags of garden waste have been sitting beside the gate path since this morning, right where people step off the pavement.",
    fields: {
      placeId: "main-gate",
      category: "litter" as IssueCategory,
      priority: "medium" as Priority,
      title: "Garden waste bags left beside the gate path",
      evidence: "Three black bags of garden waste have been beside the gate path since the morning, where people step off the pavement.",
      action: SUGGESTED_ACTIONS[0].en,
      confidence: 0.88,
    },
  },
} as const;

/** A named place the model mentioned, matched against the demo park. Nothing is guessed. */
function placeFromText(text: string): string {
  const haystack = text.toLowerCase();
  return PLACES.find((p) => haystack.includes(p.name.toLowerCase()))?.id ?? "";
}

/* ------------------------------------------------------------------ */
/* Voice note, through the browser's own speech recognition            */
/* ------------------------------------------------------------------ */

interface SpeechResult {
  results: ArrayLike<ArrayLike<{ transcript: string; isFinal: boolean }>>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResult) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionHost = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

let speechSupport: boolean | null = null;
function readSpeechSupport(): boolean {
  if (speechSupport === null) {
    const host = (typeof window === "undefined" ? {} : window) as RecognitionHost;
    speechSupport = Boolean(host.SpeechRecognition || host.webkitSpeechRecognition);
  }
  return speechSupport;
}
const noSpeechOnServer = (): boolean => false;
const neverNotify = (): (() => void) => () => {};

function useSpeech(onFinal: (text: string) => void) {
  // Reading a browser capability, not state the component owns.
  const supported = useSyncExternalStore(neverNotify, readSpeechSupport, noSpeechOnServer);
  const [listening, setListening] = useState(false);
  const [failed, setFailed] = useState(false);
  const recognition = useRef<Recognition | null>(null);

  useEffect(
    () => () => {
      recognition.current?.abort();
      recognition.current = null;
    },
    [],
  );

  const toggle = () => {
    if (recognition.current) {
      recognition.current.stop();
      return;
    }
    const host = window as RecognitionHost;
    const ctor = host.SpeechRecognition ?? host.webkitSpeechRecognition;
    if (!ctor) {
      setFailed(true);
      return;
    }
    const instance = new ctor();
    instance.lang = "en-IN";
    instance.interimResults = true;
    instance.continuous = false;
    instance.onresult = (event) => {
      let finalText = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result[0]?.isFinal) finalText += `${result[0].transcript} `;
      }
      if (finalText.trim()) onFinal(finalText.trim());
    };
    instance.onend = () => {
      setListening(false);
      recognition.current = null;
    };
    instance.onerror = () => setFailed(true);
    setFailed(false);
    recognition.current = instance;
    setListening(true);
    instance.start();
  };

  return { supported, listening, failed, toggle };
}

/* ------------------------------------------------------------------ */

/**
 * Reads the link. A new link (another kind of signal, another report being
 * edited) remounts the form, so nothing typed for one carries into the next.
 */
export function SignalForm() {
  const params = useSearchParams();
  const mode: Mode = params.get("type") === "issue" ? "issue" : "observation";
  const isTour = params.get("tour") === "1";
  const editId = params.get("edit");
  return <SignalFields key={`${mode}|${isTour}|${editId ?? ""}`} mode={mode} isTour={isTour} editId={editId} />;
}

function SignalFields({ mode, isTour, editId }: { mode: Mode; isTour: boolean; editId: string | null }) {
  const { state, update } = useStore();
  const router = useRouter();
  const toast = useToast();
  const now = useNow();

  const editing = mode === "issue" && editId ? state?.issues.find((i) => i.id === editId && i.source === "community") : undefined;

  // What the person has typed or changed, laid over the starting values.
  // Deriving it this way means an edit link can load after the device store,
  // with nothing set from an effect.
  const [typed, setTyped] = useState<Partial<Draft>>({});
  const [stepChosen, setStepChosen] = useState<1 | 2 | 3>(1);
  const [aiState, setAiState] = useState<"checking" | "configured" | "unconfigured">("checking");
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const base: Draft = {
    ...freshDraft(),
    ...(isTour ? { text: TOUR_SCENARIO[mode].text } : {}),
    ...(editing
      ? { placeId: editing.placeId, evidence: editing.evidence, category: editing.category, priority: editing.priority, title: editing.title, action: editing.action }
      : {}),
  };
  const draft: Draft = { ...base, ...typed };
  const step = editing ? Math.max(2, stepChosen) : stepChosen;

  // Ask once whether the server can structure text with AI.
  useEffect(() => {
    let alive = true;
    fetchAiStatus().then((status) => {
      if (alive) setAiState(status.configured ? "configured" : "unconfigured");
    });
    return () => {
      alive = false;
    };
  }, []);

  const patch = (changes: Partial<Draft>) => setTyped((t) => ({ ...t, ...changes }));

  const speech = useSpeech((text) => patch({ transcript: draft.transcript ? `${draft.transcript} ${text}` : text }));

  if (!state) {
    return (
      <div className="shell mt-8 max-w-3xl">
        <ViewSkeleton />
      </div>
    );
  }

  const noun = mode === "observation" ? "note" : "report";
  const today = now ? todayInIndia(now) : "";

  const canDraft = Boolean(draft.text.trim() || draft.transcript.trim() || draft.photo);
  const valid = mode === "observation" ? Boolean(draft.placeId) : Boolean(draft.placeId && draft.title.trim() && draft.evidence.trim());

  const applyAi = async () => {
    setErrors([]);
    setAiMessage(null);
    if (!canDraft) {
      setAiMessage("Add a description, a transcript or a photo first, then try again.");
      return;
    }
    if (aiState === "unconfigured") {
      setAiMessage("AI analysis is not set up on this site yet. You can complete the suggested fields yourself.");
      return;
    }
    setBusy(true);
    const outcome = await requestAnalysis({ kind: mode, text: draft.text, transcript: draft.transcript, image: draft.photo });
    setBusy(false);
    if (outcome.status !== "ok") {
      setAiMessage(outcome.message);
      if (outcome.status === "unconfigured") setAiState("unconfigured");
      return;
    }
    if (outcome.result.kind === "observation" && mode === "observation") {
      const f = outcome.result.fields;
      patch({
        placeId: draft.placeId || placeFromText(f.place),
        surface: f.surface,
        steps: f.steps,
        width: f.width,
        seating: f.seating,
        shade: f.shade,
        water: f.water,
        toilets: f.toilets,
        obstruction: f.obstruction,
        notes: draft.notes || f.notes,
        origin: "zai",
        model: outcome.model,
        confidence: f.confidence,
        imageIgnored: Boolean(draft.photo) && !outcome.imageReviewed,
      });
    } else if (outcome.result.kind === "issue" && mode === "issue") {
      const f = outcome.result.fields;
      patch({
        placeId: draft.placeId || placeFromText(f.place),
        category: f.category,
        priority: f.priority,
        title: f.title,
        evidence: f.evidence,
        action: f.action,
        origin: "zai",
        model: outcome.model,
        confidence: f.confidence,
        imageIgnored: Boolean(draft.photo) && !outcome.imageReviewed,
      });
    }
    setStepChosen(2);
  };

  const goByHand = () => {
    setAiMessage(null);
    setErrors([]);
    // The person's own words are the only thing carried across.
    if (mode === "issue") patch({ evidence: draft.evidence || draft.text.trim() });
    else patch({ notes: draft.notes || draft.text.trim() });
    setStepChosen(2);
  };

  const useSample = () => {
    setTyped({ ...TOUR_SCENARIO[mode].fields });
    setErrors([]);
    setStepChosen(2);
  };

  const reviewNext = () => {
    const problems: string[] = [];
    if (!draft.placeId) problems.push("Choose roughly where this is.");
    if (mode === "issue" && !draft.title.trim()) problems.push("Give the report a short title.");
    if (mode === "issue" && !draft.evidence.trim()) problems.push("Describe what was seen.");
    setErrors(problems);
    if (problems.length) {
      document.getElementById("signal-alert")?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setStepChosen(3);
  };

  const publish = async () => {
    setSaving(true);
    const photoId = draft.photo ? await saveMedia(draft.photo).catch(() => undefined) : undefined;
    const analysis: AIAnalysis | undefined =
      draft.origin === "manual" ? undefined : { source: draft.origin, model: draft.model, confidence: draft.confidence, reviewedAt: nowIso() };
    const base = { placeId: draft.placeId, date: today || todayInIndia(), photoId };

    if (editing) {
      const previous = editing;
      update((s) =>
        reviseIssue(s, previous.id, {
          category: draft.category,
          priority: draft.priority,
          title: draft.title,
          evidence: draft.evidence,
          action: draft.action,
          placeId: draft.placeId,
          date: previous.date,
          analysis: previous.analysis,
          photoId: photoId ?? previous.photoId,
        }),
      );
      setSaving(false);
      toast("Report updated on this device");
      router.push(`/places?tab=issues&item=${previous.id}`);
      return;
    }

    const beat = isTour ? (mode === "observation" ? "comfort" : "issue") : undefined;
    // The id is chosen here so the new record can be opened straight away.
    const options = { id: uid(mode === "observation" ? "obs" : "iss"), tourBeat: beat };
    if (mode === "observation") {
      update((s) =>
        publishObservation(
          s,
          {
            ...base,
            surface: draft.surface,
            steps: draft.steps,
            width: draft.width,
            seating: draft.seating,
            shade: draft.shade,
            water: draft.water,
            toilets: draft.toilets,
            obstruction: draft.obstruction,
            notes: draft.notes.trim() || undefined,
            analysis,
          },
          options,
        ),
      );
    } else {
      update((s) =>
        publishIssue(
          s,
          { ...base, category: draft.category, priority: draft.priority, title: draft.title, evidence: draft.evidence, action: draft.action, analysis },
          options,
        ),
      );
    }
    setSaving(false);
    toast(mode === "observation" ? "Note published on this device" : "Report published on this device");
    router.push(`/places?tab=${mode === "observation" ? "comfort" : "issues"}&item=${options.id}`);
  };

  /* ---------------------------------------------------------------- */

  return (
    <div className="shell mt-8 max-w-3xl" data-tone="clay">
      <ol className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Steps">
        {["What did you notice?", "Check the details", "Publish"].map((label, index) => {
          const number = index + 1;
          return (
            <li
              key={label}
              aria-current={step === number ? "step" : undefined}
              className={`flex items-center gap-2 text-sm ${step === number ? "font-semibold text-ink" : step > number ? "text-forest" : "text-ink-faint"}`}
            >
              <span className="num grid h-7 w-7 place-items-center rounded-full border border-line-strong text-xs font-semibold">
                {step > number ? <Icon name="check" size={14} /> : number}
              </span>
              {label}
            </li>
          );
        })}
      </ol>

      {errors.length ? (
        <div id="signal-alert" className="mt-6" role="alert">
          <Notice icon="alert">
            <span className="font-medium text-danger">Before this can go on: </span>
            {errors.join(" ")}
          </Notice>
        </div>
      ) : null}

      {/* ------------------------------------------------------------ */}
      {/* Step 1                                                       */}
      {/* ------------------------------------------------------------ */}
      {step === 1 ? (
        <section className="card mt-6 space-y-5 p-5 md:p-7" aria-labelledby="signal-step1">
          <div>
            <h2 id="signal-step1" className="text-2xl">
              {mode === "observation" ? "Describe the comfort or access you noticed" : "Describe the public-space issue"}
            </h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              {mode === "observation"
                ? "A bench, a path, an entrance. Write it, say it, or add a photo: whatever is easiest."
                : "Say what you saw and roughly where. You will check every field on the next step."}
            </p>
          </div>

          {isTour ? (
            <p className="notice">
              <Icon name="sparkles" size={18} />
              <span>
                <span className="font-medium text-ink">Tour scenario. </span>
                The text below is sample content. Publish it as it is, or change anything.
              </span>
            </p>
          ) : null}

          <Select
            label="Roughly where is it?"
            hint="An area of the park is enough. Exact positions are never asked for or shown."
            options={[{ id: "", label: "Choose an area" }, ...PLACES.map((p) => ({ id: p.id, label: p.name }))]}
            value={draft.placeId}
            onChange={(e) => patch({ placeId: e.target.value })}
          />
          <TextArea
            label="What did you notice?"
            value={draft.text}
            onChange={(e) => patch({ text: e.target.value })}
            maxLength={2000}
            placeholder={
              mode === "observation"
                ? "Two benches under the rain tree, both in good shape. The brick path is bumpy near the jetty."
                : "The middle slat on the north-bend bench lifts when you sit on it."
            }
          />
          <div className="field">
            <span className="label" id="voice-label">
              Voice note
            </span>
            {speech.supported ? (
              <Button variant={speech.listening ? "accent" : "secondary"} onClick={speech.toggle} aria-pressed={speech.listening}>
                <Icon name="mic" size={18} />
                {speech.listening ? "Listening. Tap to stop" : "Record a voice note"}
              </Button>
            ) : null}
            <TextArea
              label="Transcript"
              hint={
                speech.failed
                  ? "Recording did not work in this browser. Paste a transcript instead."
                  : speech.supported
                    ? "Recording uses your browser's own speech recognition and stops by itself. You can also paste a transcript here."
                    : "This browser has no built-in speech recognition, so paste a transcript here instead."
              }
              value={draft.transcript}
              onChange={(e) => patch({ transcript: e.target.value })}
              maxLength={3000}
              aria-labelledby="voice-label"
            />
          </div>
          <PhotoPicker value={draft.photo} onChange={(photo) => patch({ photo })} />

          {aiMessage ? (
            <div role="status">
              <Notice icon={aiState === "unconfigured" ? "info" : "alert"}>{aiMessage}</Notice>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Button variant="tone" onClick={() => void applyAi()} disabled={busy} aria-describedby="ai-status">
              <Icon name="sparkles" size={18} />
              {busy ? "Drafting with AI…" : "Draft with AI"}
            </Button>
            <Button variant="secondary" onClick={goByHand}>
              Fill in by hand
            </Button>
            {isTour ? (
              <Button variant="secondary" onClick={useSample}>
                <Icon name="sparkles" size={18} />
                Use the sample analysis
              </Button>
            ) : null}
          </div>
          <p id="ai-status" className="caption">
            {aiState === "checking"
              ? "Checking whether AI structuring is available…"
              : aiState === "configured"
                ? "AI structuring is switched on. It proposes fields; you confirm every one before anything is published."
                : "AI structuring is switched off, so nothing is analysed. The form works just as well by hand."}
          </p>
        </section>
      ) : null}

      {/* ------------------------------------------------------------ */}
      {/* Step 2                                                       */}
      {/* ------------------------------------------------------------ */}
      {step === 2 ? (
        <section className="mt-6 space-y-5" aria-labelledby="signal-step2">
          <div className="card p-5 md:p-7" role="status">
            <div className="flex flex-wrap items-center gap-2">
              {draft.origin === "zai" ? <Stamp look="tone">AI extracted, review before publishing</Stamp> : null}
              {draft.origin === "sample" ? <Stamp look="sample">Sample analysis</Stamp> : null}
              {draft.origin === "manual" ? <Stamp look="plain">Filled in by hand</Stamp> : null}
              {draft.confidence !== undefined ? (
                <span className="caption">Model confidence {Math.round(draft.confidence * 100)}%. An estimate, not a check.</span>
              ) : null}
            </div>
            <p className="mt-3 text-sm text-ink-soft">
              {mode === "observation"
                ? "Every field below is yours to change. Leave anything you are not sure of as Not sure."
                : "Every field below is yours to change. Priority is what the community should look at first; it is never an emergency rating."}
            </p>
            {draft.imageIgnored ? (
              <p className="mt-2 text-sm text-ink-soft">Your photo was attached but not analysed: no vision model is configured.</p>
            ) : null}
          </div>

          <div className="card space-y-5 p-5 md:p-7">
            <h2 id="signal-step2" className="text-2xl">
              {mode === "observation" ? "Check the details" : editing ? "Edit the report" : "Check the report"}
            </h2>
            <Select
              label="Roughly where is it?"
              options={[{ id: "", label: "Choose an area" }, ...PLACES.map((p) => ({ id: p.id, label: p.name }))]}
              value={draft.placeId}
              onChange={(e) => patch({ placeId: e.target.value })}
            />

            {mode === "observation" ? (
              <div className="grid gap-5 md:grid-cols-2">
                <ChoiceGroup legend="Path surface" options={SURFACES} value={draft.surface} onChange={(surface) => patch({ surface })} />
                <ChoiceGroup legend="Steps or curb" options={STEP_LEVELS} value={draft.steps} onChange={(steps) => patch({ steps })} />
                <ChoiceGroup legend="Path width" options={PATH_WIDTHS} value={draft.width} onChange={(width) => patch({ width })} />
                <ChoiceGroup legend="Seating" options={SEATING} value={draft.seating} onChange={(seating) => patch({ seating })} />
                <ChoiceGroup legend="Shade" options={SHADE} value={draft.shade} onChange={(shade) => patch({ shade })} />
                <ChoiceGroup legend="Drinking water" options={YES_NO_UNKNOWN} value={draft.water} onChange={(water) => patch({ water })} />
                <ChoiceGroup legend="Toilets" options={YES_NO_UNKNOWN} value={draft.toilets} onChange={(toilets) => patch({ toilets })} />
                <ChoiceGroup legend="Obstruction" options={OBSTRUCTIONS} value={draft.obstruction} onChange={(obstruction) => patch({ obstruction })} />
                <TextArea
                  label="Short note (optional)"
                  className="md:col-span-2"
                  value={draft.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                  maxLength={400}
                />
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                <div className="md:col-span-2">
                  <TextInput label="Short title" value={draft.title} onChange={(e) => patch({ title: e.target.value })} maxLength={80} required />
                </div>
                <ChoiceGroup legend="Category" options={ISSUE_CATEGORIES} value={draft.category} onChange={(category) => patch({ category })} />
                <ChoiceGroup
                  legend="Community priority"
                  options={PRIORITIES}
                  value={draft.priority}
                  onChange={(priority) => patch({ priority })}
                  hint="What neighbours should look at first. Not a safety or emergency classification."
                />
                <TextArea
                  label="What was seen"
                  className="md:col-span-2"
                  value={draft.evidence}
                  onChange={(e) => patch({ evidence: e.target.value })}
                  maxLength={600}
                  required
                />
                <Select
                  label="Suggested next action"
                  className="md:col-span-2"
                  hint="Each action has a pre-written Marathi line for the share text."
                  options={SUGGESTED_ACTIONS.map((a) => ({ id: a.en, label: a.en }))}
                  value={draft.action}
                  onChange={(e) => patch({ action: e.target.value })}
                />
              </div>
            )}

            <PhotoPicker value={draft.photo} onChange={(photo) => patch({ photo })} />

            {mode === "issue" ? <SharePreview draft={draft} author={state.profile.firstName} date={editing?.date ?? today} /> : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <ButtonLink href="/places" variant="quiet">
              <Icon name="arrow-left" size={18} />
              Back to Places
            </ButtonLink>
            {editing ? null : (
              <Button variant="secondary" onClick={() => setStepChosen(1)}>
                Back to what I noticed
              </Button>
            )}
            <Button variant="tone" onClick={reviewNext}>
              Continue
              <Icon name="arrow-right" size={18} />
            </Button>
          </div>
        </section>
      ) : null}

      {/* ------------------------------------------------------------ */}
      {/* Step 3                                                       */}
      {/* ------------------------------------------------------------ */}
      {step === 3 ? (
        <section className="card mt-6 space-y-5 p-5 md:p-7" aria-labelledby="signal-step3">
          <div>
            <h2 id="signal-step3" className="text-2xl">
              {editing ? "Save this report" : mode === "observation" ? "Publish this note" : "Publish this report"}
            </h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              {mode === "observation"
                ? "It appears in Places right away, for anyone using this device."
                : "It appears in Places right away. Sharing it is up to you, and it is not an official complaint."}
            </p>
          </div>

          <dl className="grid gap-x-6 text-sm sm:grid-cols-2">
            <SummaryRow label="Where">{placeById(draft.placeId)?.name}</SummaryRow>
            <SummaryRow label="Noticed">{today ? fmtDate(today) : "Today"}</SummaryRow>
            <SummaryRow label="Shown as">{state.profile.consents.publicFirstName ? state.profile.firstName : "Someone"}</SummaryRow>
            <SummaryRow label="Filled in">
              {draft.origin === "zai" ? "AI, then checked by you" : draft.origin === "sample" ? "Sample analysis" : "By hand"}
            </SummaryRow>
            {mode === "observation" ? (
              <>
                <SummaryRow label="Surface">{label(SURFACES, draft.surface)}</SummaryRow>
                <SummaryRow label="Steps">{label(STEP_LEVELS, draft.steps)}</SummaryRow>
                <SummaryRow label="Path width">{label(PATH_WIDTHS, draft.width)}</SummaryRow>
                <SummaryRow label="Seating">{label(SEATING, draft.seating)}</SummaryRow>
                <SummaryRow label="Shade">{label(SHADE, draft.shade)}</SummaryRow>
                <SummaryRow label="Drinking water">{label(YES_NO_UNKNOWN, draft.water)}</SummaryRow>
                <SummaryRow label="Toilets">{label(YES_NO_UNKNOWN, draft.toilets)}</SummaryRow>
                <SummaryRow label="Obstruction">{label(OBSTRUCTIONS, draft.obstruction)}</SummaryRow>
              </>
            ) : (
              <>
                <SummaryRow label="Category">{label(ISSUE_CATEGORIES, draft.category)}</SummaryRow>
                <SummaryRow label="Priority">{label(PRIORITIES, draft.priority)}</SummaryRow>
                <SummaryRow label="Suggested action" wide>
                  {draft.action}
                </SummaryRow>
              </>
            )}
          </dl>

          {draft.photo ? (
            <>
              {/* The person's own photo, kept on this device. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={draft.photo} alt="The photo that will be attached" className="h-40 w-full rounded-tile object-cover" />
            </>
          ) : null}

          {mode === "issue" ? <Notice icon="alert">This creates a community report. It does not file an official municipal complaint.</Notice> : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="secondary" onClick={() => setStepChosen(2)}>
              <Icon name="arrow-left" size={18} />
              Back to the details
            </Button>
            <Button variant="tone" onClick={() => void publish()} disabled={!valid || saving}>
              <Icon name="check" size={18} />
              {saving ? "Saving…" : editing ? "Save changes" : `Publish ${noun}`}
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function label<T extends string>(options: readonly { id: T; label: string }[], id: T): string {
  return options.find((o) => o.id === id)?.label ?? id;
}

function SummaryRow({ label: name, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`flex justify-between gap-4 border-b border-line py-2.5 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-ink-soft">{name}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

/** Enough of a report for the share-text preview while the form is being filled. Null until the date is known. */
function previewIssue(draft: Draft, author: string, date: string): CivicIssue | null {
  if (!date) return null;
  return {
    id: "preview",
    source: "community",
    status: "community_submitted",
    date,
    createdAt: "",
    category: draft.category,
    priority: draft.priority,
    placeId: draft.placeId,
    title: draft.title || "Untitled report",
    evidence: draft.evidence || "Not written yet.",
    action: draft.action,
    author,
  };
}

/** The share text as it would go out: the report's own date when editing, otherwise today. */
function SharePreview({ draft, author, date }: { draft: Draft; author: string; date: string }) {
  const preview = previewIssue(draft, author, date);
  return (
    <Details summary="Preview the share text (English and Marathi)">
      <div className="space-y-3">
        <p className="caption">Marathi uses pre-written phrases. Your own words stay in English: a template, not a live translation.</p>
        {preview ? (
          <>
            <pre className="well overflow-x-auto whitespace-pre-wrap font-sans text-sm text-ink" lang="en">
              {shareTextEN(preview, "Community submitted")}
            </pre>
            <pre className="well overflow-x-auto whitespace-pre-wrap font-sans text-sm text-ink" lang="mr">
              {shareTextMR(preview, "Community submitted")}
            </pre>
          </>
        ) : (
          <p className="well">The date is added as soon as it is known.</p>
        )}
      </div>
    </Details>
  );
}
