"use client";
/**
 * The demo tour: five beats, each a real action somewhere in the app. Each
 * beat remembers what it created, so it can be undone without touching
 * anything a person added themselves.
 */
import { useState } from "react";
import { impact, markTourBeat, undoTourBeat, TOUR_BEATS, type TourBeatId } from "@/lib/actions";
import { fmtINR } from "@/lib/format";
import { useStore } from "@/lib/store";
import { Icon, type IconName } from "./icons";
import { Notice, SampleNotice } from "./page";
import { Button, ButtonLink, ConfirmDialog, CountUp, Ring, Stamp, ViewSkeleton, useToast, cx } from "./ui";

interface Beat {
  id: TourBeatId;
  title: string;
  text: string;
  href: string;
  cta: string;
  icon: IconName;
  tone: string;
}

const BEATS: Beat[] = [
  {
    id: "comfort",
    title: "Publish an access note",
    text: "Describe a bench. Load the sample analysis or fill the fields by hand, check every one, and publish.",
    href: "/signal?type=observation&tour=1",
    cta: "Add the note",
    icon: "bench",
    tone: "clay",
  },
  {
    id: "issue",
    title: "Report an issue",
    text: "Three bags of garden waste become a report with a suggested action and a share text in two languages.",
    href: "/signal?type=issue&tour=1",
    cta: "Report the issue",
    icon: "flag",
    tone: "clay",
  },
  {
    id: "cobuy",
    title: "Join a co-buy",
    text: "A quantity is prefilled. Twelve kilos takes the tomato circle past its first minimum: watch the price unlock and the saving appear.",
    href: "/buy?c=cobuy-tomatoes&pledge=12&tour=1",
    cta: "Commit interest",
    icon: "cart",
    tone: "moss",
  },
  {
    id: "circle",
    title: "Join the circle",
    text: "A first name, what you came for, your energy. See the small group it makes, and the reasons it was made.",
    href: "/connect?tour=1",
    cta: "Join the circle",
    icon: "users",
    tone: "plum",
  },
  {
    id: "impact",
    title: "See what it added up to",
    text: "The numbers on the home page are worked out from what is on this device, including what this tour added.",
    href: "",
    cta: "Show the impact",
    icon: "chart",
    tone: "forest",
  },
];

/** Where to see the result of a beat once it has been done. */
const seeAfter: Record<TourBeatId, (ids: string[]) => string> = {
  comfort: (ids) => `/places?tab=comfort${ids[0] ? `&item=${ids[0]}` : ""}`,
  issue: (ids) => `/places?tab=issues${ids[0] ? `&item=${ids[0]}` : ""}`,
  cobuy: () => "/buy?c=cobuy-tomatoes",
  circle: () => "/connect",
  impact: () => "/#impact-title",
};

export function TourView() {
  const { state, update } = useStore();
  const toast = useToast();
  const [showImpact, setShowImpact] = useState(false);
  const [confirming, setConfirming] = useState(false);

  if (!state) {
    return (
      <div className="shell mt-8 max-w-3xl" data-tone="clay">
        <ViewSkeleton lines={5} />
      </div>
    );
  }

  const done = TOUR_BEATS.filter((beat) => state.tour.done.includes(beat));
  const next = BEATS.find((beat) => !done.includes(beat.id));
  const totals = impact(state);

  const undo = (beat: TourBeatId) => {
    update((s) => undoTourBeat(s, beat));
    if (beat === "impact") setShowImpact(false);
    toast("That step was undone. Only what the tour added was removed.");
  };

  return (
    <div className="shell mt-8 max-w-3xl" data-tone="clay">
      <div className="card flex flex-wrap items-center gap-5 p-5 md:p-6">
        <Ring value={done.length / BEATS.length} size="4.5rem">
          <span className="num text-sm font-semibold">
            {done.length}/{BEATS.length}
          </span>
        </Ring>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Tour</p>
          <h2 className="mt-1 text-2xl">Five things the app can do, done for real on this device</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {next ? `Next: ${next.title}.` : "All five steps are done. Undo any of them, or keep what you made."} Each step can be undone, and undo removes only what the tour itself added.
          </p>
        </div>
        {done.length ? (
          <Button variant="secondary" size="sm" onClick={() => setConfirming(true)}>
            <Icon name="refresh" size={16} />
            Reset the tour
          </Button>
        ) : null}
      </div>

      {done.length === 0 ? (
        <div className="mt-4">
          <SampleNotice>The tour uses sample content, labelled as such wherever it appears.</SampleNotice>
        </div>
      ) : null}

      <ol className="mt-6 space-y-4">
        {BEATS.map((beat, index) => {
          const isDone = done.includes(beat.id);
          const isNext = beat.id === next?.id;
          const ids = state.tour.created[beat.id] ?? [];
          return (
            <li
              key={beat.id}
              className={cx("card flex flex-col gap-4 p-5 md:flex-row md:items-start", isNext && "ring-2 ring-clay ring-offset-2 ring-offset-paper")}
              aria-current={isNext ? "step" : undefined}
            >
              <span className="tile" data-tone={beat.tone}>
                {isDone ? <Icon name="check" size={22} /> : <Icon name={beat.icon} size={22} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="num caption">
                  Step {index + 1} of {BEATS.length}
                </p>
                <h3 className="mt-0.5 text-xl">{beat.title}</h3>
                <p className="mt-1 text-sm text-ink-soft">{beat.text}</p>

                {beat.id === "impact" && showImpact ? (
                  <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" data-tone="forest">
                    <div className="rounded-tile bg-sunken p-3">
                      <dt className="caption">Group saving</dt>
                      <dd className="num font-display text-2xl">
                        <CountUp value={totals.saving} format={(n) => fmtINR(n)} />
                      </dd>
                    </div>
                    <div className="rounded-tile bg-sunken p-3">
                      <dt className="caption">Access notes</dt>
                      <dd className="num font-display text-2xl">
                        <CountUp value={totals.observations} />
                      </dd>
                    </div>
                    <div className="rounded-tile bg-sunken p-3">
                      <dt className="caption">Open reports</dt>
                      <dd className="num font-display text-2xl">
                        <CountUp value={totals.issuesReady} />
                      </dd>
                    </div>
                    <div className="rounded-tile bg-sunken p-3">
                      <dt className="caption">People</dt>
                      <dd className="num font-display text-2xl">
                        <CountUp value={totals.people} />
                      </dd>
                    </div>
                  </dl>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {isDone ? (
                    <Stamp look="ok">Done</Stamp>
                  ) : isNext ? (
                    <Stamp look="tone">Start here</Stamp>
                  ) : (
                    <Stamp>Not yet</Stamp>
                  )}
                  {!isDone ? (
                    beat.id === "impact" ? (
                      <Button
                        variant="tone"
                        size="sm"
                        onClick={() => {
                          setShowImpact(true);
                          update((s) => markTourBeat(s, "impact"));
                        }}
                      >
                        {beat.cta}
                      </Button>
                    ) : (
                      <ButtonLink href={beat.href} variant="tone" size="sm">
                        {beat.cta}
                        <Icon name="arrow-right" size={16} />
                      </ButtonLink>
                    )
                  ) : null}
                  {isDone ? (
                    <>
                      <ButtonLink href={seeAfter[beat.id](ids)} variant="secondary" size="sm">
                        See it
                      </ButtonLink>
                      <Button variant="quiet" size="sm" onClick={() => undo(beat.id)}>
                        <Icon name="refresh" size={16} />
                        Undo this step
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-6">
        <Notice icon="info">
          Everything the tour creates is stored in this browser only, under your profile. Undo removes only what the tour added: a note you typed
          yourself, or a pledge you changed, stays.
        </Notice>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Reset the whole tour?"
        confirmLabel="Undo all five steps"
        danger
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          update((s) => TOUR_BEATS.reduce((acc, beat) => undoTourBeat(acc, beat), s));
          setShowImpact(false);
          toast("Tour reset. What you added yourself is still there.");
        }}
      >
        The tour&apos;s own notes, report, pledge and circle are removed. Anything you added outside the tour is kept.
      </ConfirmDialog>
    </div>
  );
}
