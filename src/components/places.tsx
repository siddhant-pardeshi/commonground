"use client";
/**
 * Places: Parkability comfort notes and CivicSignal issue reports, on one
 * map with a list beside it and a detail sheet for each item.
 */
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { addFlag, setIssueStatus, visible } from "@/lib/actions";
import { fmtDate } from "@/lib/format";
import {
  COMFORT_FILTERS,
  DISCLAIMER_ISSUES,
  DISCLAIMER_OBSERVATIONS,
  comfortTags,
  observationMatches,
  shareTextEN,
  shareTextMR,
  strollerSignal,
  type ComfortFilter,
} from "@/lib/logic/signal";
import { PLACES, placeById } from "@/lib/seed";
import { useMedia, useStore } from "@/lib/store";
import {
  ISSUE_CATEGORIES,
  OBSTRUCTIONS,
  PATH_WIDTHS,
  PRIORITIES,
  SEATING,
  SHADE,
  STEP_LEVELS,
  STATUS_LABELS,
  SURFACES,
  YES_NO_UNKNOWN,
  type AIAnalysis,
  type CivicIssue,
  type FlagKind,
  type IssueCategory,
  type Observation,
  type Option,
} from "@/lib/types";
import { Icon } from "./icons";
import { ParkMap, type MapPin } from "./park-map";
import { Notice } from "./page";
import { renderShareCard } from "./share-card";
import {
  Avatar,
  Button,
  ButtonLink,
  Chip,
  ChoiceGroup,
  Dialog,
  EmptyState,
  SampleTag,
  Stamp,
  TextArea,
  ViewSkeleton,
  statusLook,
  useCopy,
  useToast,
} from "./ui";

const labelOf = <T extends string>(id: T, options: readonly Option<T>[]): string => options.find((o) => o.id === id)?.label ?? id;

const FLAG_REASONS: Option<FlagKind>[] = [
  { id: "incorrect", label: "The details are wrong" },
  { id: "unsafe", label: "It is unsafe or misleading" },
  { id: "duplicate", label: "It repeats another note" },
  { id: "other", label: "Something else" },
];

const STROLLER_TEXT = { yes: "Stroller-friendly signal", partly: "Partly workable with a stroller", no: "Hard with a stroller" } as const;

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

/** Where the structured fields came from. Never presented as verified. */
function AnalysisStamp({ analysis }: { analysis?: AIAnalysis }) {
  if (!analysis) return <Stamp look="plain">Filled in by hand</Stamp>;
  if (analysis.source === "sample") return <Stamp look="sample">Sample analysis</Stamp>;
  return (
    <Stamp look="tone" className="max-w-full whitespace-normal normal-case tracking-normal">
      AI extracted, reviewed by a person{analysis.confidence ? ` · model confidence ${Math.round(analysis.confidence * 100)}%` : ""}
    </Stamp>
  );
}

function Photo({ photoId, alt }: { photoId?: string; alt: string }) {
  const src = useMedia(photoId);
  if (!photoId || !src) return null;
  return (
    <>
      {/* A photo stored on this device: there is no optimised copy to fetch. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="max-h-72 w-full rounded-tile object-cover" />
    </>
  );
}

function FlagDialog({ open, onClose, targetId }: { open: boolean; onClose: () => void; targetId: string }) {
  const { update } = useStore();
  const toast = useToast();
  const [kind, setKind] = useState<FlagKind>("incorrect");
  const [note, setNote] = useState("");

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Report or correct this"
      description="A steward reads flags from this device's list. For now the flag is kept here."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              update((s) => addFlag(s, { kind, targetId, note: note.trim() || undefined }));
              setNote("");
              toast("Flag saved on this device. Thank you.");
              onClose();
            }}
          >
            Send flag
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ChoiceGroup legend="What is wrong?" options={FLAG_REASONS} value={kind} onChange={setKind} />
        <TextArea label="Anything else (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Parkability                                                         */
/* ------------------------------------------------------------------ */

function ObservationCard({ observation, onOpen }: { observation: Observation; onOpen: () => void }) {
  const place = placeById(observation.placeId);
  const tags = comfortTags(observation);
  return (
    <li>
      <button type="button" className="card flex w-full flex-col gap-3 p-4 text-left transition-shadow hover:shadow-float" onClick={onOpen}>
        <span className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2.5">
            <Avatar name={observation.author} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-medium text-ink">
                {place?.name ?? "Around the park"}
              </span>
              <span className="caption block">
                {observation.author} · {fmtDate(observation.date)}
              </span>
            </span>
          </span>
          {observation.source === "sample" ? <SampleTag /> : <Stamp look="tone">Community submitted</Stamp>}
        </span>
        <span className="line-clamp-2 text-sm text-ink-soft">{observation.notes || "No written note, just the fields."}</span>
        {tags.length ? (
          <span className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </span>
        ) : null}
      </button>
    </li>
  );
}

function ObservationDialog({ observation, onClose }: { observation: Observation | null; onClose: () => void }) {
  const [flagging, setFlagging] = useState(false);
  const item = observation;
  const place = item ? placeById(item.placeId) : undefined;

  return (
    <>
      <Dialog
        open={Boolean(item)}
        onClose={onClose}
        title={place?.name ?? "Observation"}
        description={item ? `${item.author} · noticed ${fmtDate(item.date)}` : undefined}
        footer={
          item ? (
            <>
              <Button variant="quiet" onClick={() => setFlagging(true)}>
                <Icon name="flag" size={18} />
                Report or correct
              </Button>
              <ButtonLink href="/signal?type=observation" variant="secondary">
                Add your own note
              </ButtonLink>
            </>
          ) : null
        }
      >
        {item ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {item.source === "sample" ? <SampleTag /> : null}
              <AnalysisStamp analysis={item.analysis} />
            </div>
            <Photo photoId={item.photoId} alt="Photo attached to this note" />
            <dl className="grid gap-x-6 sm:grid-cols-2">
              {(
                [
                  ["Path surface", labelOf(item.surface, SURFACES)],
                  ["Steps or curb", labelOf(item.steps, STEP_LEVELS)],
                  ["Path width", labelOf(item.width, PATH_WIDTHS)],
                  ["Seating", labelOf(item.seating, SEATING)],
                  ["Shade", labelOf(item.shade, SHADE)],
                  ["Drinking water", labelOf(item.water, YES_NO_UNKNOWN)],
                  ["Toilets", labelOf(item.toilets, YES_NO_UNKNOWN)],
                  ["Obstruction", labelOf(item.obstruction, OBSTRUCTIONS)],
                ] as const
              ).map(([key, value]) => (
                <div key={key} className="flex justify-between gap-4 border-b border-line py-2.5">
                  <dt className="text-sm text-ink-soft">{key}</dt>
                  <dd className="text-right text-sm font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="flex items-center gap-2 text-sm">
              <Icon name="stroller" size={20} className="text-sky" />
              {STROLLER_TEXT[strollerSignal(item)]}, going by what neighbours have reported.
            </p>
            {item.notes ? <p className="text-[15px] leading-relaxed text-ink">{item.notes}</p> : null}
            <Notice>{DISCLAIMER_OBSERVATIONS}</Notice>
          </div>
        ) : null}
      </Dialog>
      <FlagDialog open={flagging} onClose={() => setFlagging(false)} targetId={item?.id ?? ""} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* CivicSignal                                                         */
/* ------------------------------------------------------------------ */

function IssueCard({ issue, onOpen }: { issue: CivicIssue; onOpen: () => void }) {
  const place = placeById(issue.placeId);
  return (
    <li>
      <button type="button" className="card flex w-full flex-col gap-2.5 p-4 text-left transition-shadow hover:shadow-float" onClick={onOpen}>
        <span className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">{labelOf(issue.category, ISSUE_CATEGORIES)}</span>
          <Stamp look={statusLook(issue.status)}>{STATUS_LABELS[issue.status]}</Stamp>
          {issue.source === "sample" ? <SampleTag /> : null}
        </span>
        <span className="font-display text-xl text-ink">{issue.title}</span>
        <span className="line-clamp-2 text-sm text-ink-soft">{issue.evidence}</span>
        <span className="caption flex flex-wrap items-center gap-x-2">
          <span className="font-medium text-clay">Community priority: {labelOf(issue.priority, PRIORITIES)}</span>
          <span aria-hidden="true">·</span>
          <span>
            {place?.name ?? "Around the park"} · {issue.author} · {fmtDate(issue.date)}
          </span>
        </span>
      </button>
    </li>
  );
}

function IssueDialog({ issue, onClose }: { issue: CivicIssue | null; onClose: () => void }) {
  const { update } = useStore();
  const router = useRouter();
  const copy = useCopy();
  const toast = useToast();
  const [flagging, setFlagging] = useState(false);
  const [sharing, setSharing] = useState(false);
  const item = issue;
  const place = item ? placeById(item.placeId) : undefined;
  const statusLabel = item ? STATUS_LABELS[item.status] : "";
  const cardData = item
    ? {
        category: labelOf(item.category, ISSUE_CATEGORIES),
        priority: labelOf(item.priority, PRIORITIES),
        title: item.title,
        where: `${place?.name ?? "Around the park"} (Kamala Nehru Park area)`,
        noticed: fmtDate(item.date),
        action: item.action,
        status: statusLabel,
      }
    : null;

  const download = async () => {
    if (!cardData) return;
    const file = await renderShareCard(cardData);
    if (!file) {
      toast("This browser could not draw the card. Copy the text instead.");
      return;
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Share card downloaded");
  };

  const share = async () => {
    if (!item || !cardData) return;
    const text = shareTextEN(item, statusLabel);
    if (typeof navigator.share === "function") {
      setSharing(true);
      try {
        const file = await renderShareCard(cardData);
        if (file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: item.title, text, files: [file] });
        } else {
          await navigator.share({ title: item.title, text });
        }
        return;
      } catch (problem) {
        // Someone closing the share sheet is not an error. Anything else falls through to copying.
        if (!(problem instanceof DOMException && problem.name === "AbortError")) copy(text, "Could not open sharing, so the report was copied instead");
        return;
      } finally {
        setSharing(false);
      }
    }
    copy(text, "Sharing is not available here, so the report was copied");
  };

  return (
    <>
      <Dialog
        open={Boolean(item)}
        onClose={onClose}
        title={item?.title ?? "Report"}
        description={item ? `${labelOf(item.category, ISSUE_CATEGORIES)} · ${place?.name ?? "Around the park"} · noticed ${fmtDate(item.date)}` : undefined}
        wide
        footer={
          item ? (
            <>
              <Button variant="quiet" onClick={() => setFlagging(true)}>
                <Icon name="flag" size={18} />
                Report or correct
              </Button>
              {item.source === "community" ? (
                <Button variant="secondary" onClick={() => router.push(`/signal?type=issue&edit=${item.id}`)}>
                  <Icon name="edit" size={18} />
                  Edit
                </Button>
              ) : null}
              {item.source === "community" ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    update((s) => setIssueStatus(s, item.id, item.status === "resolved" ? "active" : "resolved"));
                  }}
                >
                  {item.status === "resolved" ? "Reopen" : "Mark resolved"}
                </Button>
              ) : null}
              <Button onClick={() => void share()} disabled={sharing}>
                <Icon name="share" size={18} />
                {sharing ? "Opening…" : "Share"}
              </Button>
            </>
          ) : null
        }
      >
        {item && cardData ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Stamp look={statusLook(item.status)}>{statusLabel}</Stamp>
              <Stamp look={item.priority === "high" ? "danger" : item.priority === "medium" ? "warn" : "plain"}>Community priority: {labelOf(item.priority, PRIORITIES)}</Stamp>
              {item.source === "sample" ? <SampleTag /> : null}
              <AnalysisStamp analysis={item.analysis} />
            </div>
            <Notice icon="alert">{DISCLAIMER_ISSUES}</Notice>
            <Photo photoId={item.photoId} alt="Photo attached to this report" />
            <div className="space-y-2">
              <h3 className="text-lg">What was seen</h3>
              <p className="text-[15px] leading-relaxed text-ink">{item.evidence}</p>
            </div>
            <div className="well">
              <p className="caption">Suggested next action</p>
              <p className="mt-1 text-[15px] text-ink">{item.action}</p>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg">Share text</h3>
              <pre className="well overflow-x-auto whitespace-pre-wrap font-sans text-sm text-ink" lang="en">
                {shareTextEN(item, statusLabel)}
              </pre>
              <div>
                <p className="caption mb-1.5">
                  Marathi, from pre-written phrases. The reporter&apos;s own words stay in English: this is a template, not a live translation.
                </p>
                <pre className="well overflow-x-auto whitespace-pre-wrap font-sans text-sm text-ink" lang="mr">
                  {shareTextMR(item, statusLabel)}
                </pre>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => copy(shareTextEN(item, statusLabel), "English report copied")}>
                  <Icon name="copy" size={16} />
                  Copy English
                </Button>
                <Button variant="secondary" size="sm" onClick={() => copy(shareTextMR(item, statusLabel), "Marathi report copied")}>
                  <Icon name="copy" size={16} />
                  Copy Marathi
                </Button>
                <Button variant="secondary" size="sm" onClick={() => void download()}>
                  <Icon name="download" size={16} />
                  Download share card
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Dialog>
      <FlagDialog open={flagging} onClose={() => setFlagging(false)} targetId={item?.id ?? ""} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The view                                                            */
/* ------------------------------------------------------------------ */

function newest<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function PlacesView() {
  const { state } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const [tabChoice, setTabChoice] = useState<"comfort" | "issues">(params.get("tab") === "issues" ? "issues" : "comfort");
  const [openId, setOpenId] = useState<string | null>(params.get("item"));
  const [comfortFilter, setComfortFilter] = useState<ComfortFilter | "all">("all");
  const [category, setCategory] = useState<IssueCategory | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"open" | "resolved">("open");
  const [place, setPlace] = useState<string | null>(null);

  if (!state) {
    return (
      <div className="shell mt-8">
        <ViewSkeleton />
      </div>
    );
  }

  const demo = state.profile.demoMode;
  const allObservations = visible(state.observations, demo);
  const allIssues = visible(state.issues, demo);

  // An item named in the link decides which tab opens, so the link can be shared.
  const linkedIsIssue = openId ? allIssues.some((i) => i.id === openId) : false;
  const tab = openId ? (linkedIsIssue ? "issues" : "comfort") : tabChoice;

  const observations = newest(
    allObservations.filter((o) => (comfortFilter === "all" || observationMatches(o, comfortFilter)) && (!place || o.placeId === place)),
  );
  const issues = newest(
    allIssues.filter(
      (i) =>
        (category === "all" || i.category === category) &&
        (!place || i.placeId === place) &&
        (statusFilter === "resolved") === (i.status === "resolved"),
    ),
  );

  const counts = new Map<string, number>();
  for (const item of tab === "comfort" ? observations : issues) counts.set(item.placeId, (counts.get(item.placeId) ?? 0) + 1);
  const noun = tab === "comfort" ? "notes" : "reports";

  const pins: MapPin[] = PLACES.flatMap((p) => {
    const count = counts.get(p.id);
    if (!count) return [];
    return [
      {
        place: p,
        count,
        label: `${p.name}: ${count} ${count === 1 ? noun.slice(0, -1) : noun}. Show only this place.`,
        active: place === p.id,
        onSelect: () => setPlace(place === p.id ? null : p.id),
      },
    ];
  });

  const closeDialog = () => {
    setOpenId(null);
    router.replace(`/places?tab=${tab}`, { scroll: false });
  };

  const switchTab = (next: "comfort" | "issues") => {
    setTabChoice(next);
    setPlace(null);
    setOpenId(null);
    router.replace(`/places?tab=${next}`, { scroll: false });
  };

  return (
    <div className="shell mt-8" data-tone="clay">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="What to show on the map">
        <Chip pressed={tab === "comfort"} onClick={() => switchTab("comfort")} icon="bench">
          Comfort and access
          <span className="num opacity-80">{allObservations.length}</span>
        </Chip>
        <Chip pressed={tab === "issues"} onClick={() => switchTab("issues")} icon="flag">
          Issue reports
          <span className="num opacity-80">{allIssues.length}</span>
        </Chip>
        <ButtonLink href={tab === "comfort" ? "/signal?type=observation" : "/signal?type=issue"} variant="tone" size="sm" className="ml-auto">
          <Icon name="plus" size={16} />
          {tab === "comfort" ? "Add a note" : "Report an issue"}
        </ButtonLink>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filters">
        {tab === "comfort"
          ? ([{ id: "all" as const, label: "All notes" }, ...COMFORT_FILTERS].map((filter) => (
              <Chip key={filter.id} pressed={comfortFilter === filter.id} onClick={() => setComfortFilter(filter.id)} className="shrink-0">
                {filter.label}
              </Chip>
            )))
          : ([{ id: "all" as const, label: "All types" }, ...ISSUE_CATEGORIES].map((option) => (
              <Chip key={option.id} pressed={category === option.id} onClick={() => setCategory(option.id)} className="shrink-0">
                {option.label}
              </Chip>
            )))}
        {tab === "issues" ? (
          <>
            <Chip pressed={statusFilter === "open"} onClick={() => setStatusFilter("open")} className="shrink-0">
              Open
            </Chip>
            <Chip pressed={statusFilter === "resolved"} onClick={() => setStatusFilter("resolved")} className="shrink-0">
              Resolved
            </Chip>
          </>
        ) : null}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <ParkMap
            pins={pins}
            caption={`Illustrated map of the neighbourhood showing ${pins.length} areas with ${tab === "comfort" ? "comfort notes" : "issue reports"}. The list beside it has every item.`}
          />
          {place ? (
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <Icon name="pin" size={18} className="text-clay" />
              Showing {placeById(place)?.name ?? "one place"} only.
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={() => setPlace(null)}
              >
                Show every place
              </button>
            </p>
          ) : (
            <p className="caption mt-3">Choose a pin to show one place. The list always has everything.</p>
          )}
        </div>

        <div className="min-w-0">
          {tab === "comfort" ? (
            <>
              <Notice className="mb-4">{DISCLAIMER_OBSERVATIONS}</Notice>
              {observations.length ? (
                <ul className="space-y-2.5">
                  {observations.map((o) => (
                    <ObservationCard key={o.id} observation={o} onOpen={() => setOpenId(o.id)} />
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon="bench"
                  title="No notes match yet"
                  action={
                    <>
                      <Button variant="secondary" size="sm" onClick={() => { setComfortFilter("all"); setPlace(null); }}>
                        Clear filters
                      </Button>
                      <ButtonLink href="/signal?type=observation" size="sm">
                        Add the first note
                      </ButtonLink>
                    </>
                  }
                >
                  Nobody has written up a note for this yet. Your note would be the first.
                </EmptyState>
              )}
            </>
          ) : (
            <>
              <Notice icon="alert" className="mb-4">
                {DISCLAIMER_ISSUES}
              </Notice>
              {issues.length ? (
                <ul className="space-y-2.5">
                  {issues.map((i) => (
                    <IssueCard key={i.id} issue={i} onOpen={() => setOpenId(i.id)} />
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon="flag"
                  title="Nothing here with these filters"
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setCategory("all");
                        setPlace(null);
                      }}
                    >
                      Clear filters
                    </Button>
                  }
                >
                  Try another type of issue, or report one yourself.
                </EmptyState>
              )}
            </>
          )}
          {demo ? <SampleTag className="mt-4" /> : null}
        </div>
      </div>

      <ObservationDialog observation={openId ? allObservations.find((o) => o.id === openId) ?? null : null} onClose={closeDialog} />
      <IssueDialog issue={openId ? allIssues.find((i) => i.id === openId) ?? null : null} onClose={closeDialog} />
    </div>
  );
}
