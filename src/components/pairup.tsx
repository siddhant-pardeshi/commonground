"use client";
/**
 * PairUp. Two people who already know each other explore the park together.
 *
 * They pick a trail and a meeting point and share a six-character code. The
 * code itself carries the trail and the meeting point, so it works on a
 * second phone with nothing but the code. Nobody's location is ever shared:
 * each person says for themselves when they have reached the landmark.
 */
import { useState } from "react";
import { joinPairWithCode, removePair, setPairHere, simulatePartner, startPair, togglePairStop } from "@/lib/actions";
import { pairRoute, pairSummary, walkGuide } from "@/lib/logic/connect";
import { MEETUPS, TRAILS, placeById } from "@/lib/seed";
import { useStore } from "@/lib/store";
import type { Pair } from "@/lib/types";
import { Icon } from "./icons";
import { ParkMap, type MapPin } from "./park-map";
import { Notice } from "./page";
import { Button, ButtonLink, ChoiceGroup, ConfirmDialog, Progress, QrCode, Stamp, TextInput, useCopy, useOrigin, useToast, cx } from "./ui";

/* ------------------------------------------------------------------ */
/* Starting or joining a pair                                          */
/* ------------------------------------------------------------------ */

function PairSetup({ initialCode }: { initialCode: string }) {
  const { state, update } = useStore();
  const [trailId, setTrailId] = useState("");
  const [meetupId, setMeetupId] = useState("");
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string | null>(null);

  const trail = TRAILS.find((t) => t.id === trailId);
  const meetup = MEETUPS.find((m) => m.id === meetupId);

  const create = () => {
    if (!trailId || !meetupId) {
      setError("Choose a trail and a meeting point first.");
      return;
    }
    setError(null);
    update((s) => startPair(s, trailId, meetupId).state);
  };

  const join = () => {
    if (!state) return;
    const result = joinPairWithCode(state, code);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError(null);
    update(() => result.state);
  };

  return (
    <div className="card space-y-6 p-5 md:p-7">
      <div>
        <h3 className="text-xl">Start a pair</h3>
        <p className="mt-1.5 text-sm text-ink-soft">
          You get one short code to share. Your partner enters it, and both of you have the same trail and the same meeting point.
        </p>
      </div>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <fieldset className="field">
        <legend className="label">1. Choose a trail</legend>
        <div className="grid gap-3 md:grid-cols-3">
          {TRAILS.map((option) => {
            const checked = option.id === trailId;
            return (
              <label
                key={option.id}
                className={cx(
                  "card block cursor-pointer p-4 transition-shadow has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-rose",
                  checked ? "ring-2 ring-rose ring-offset-2 ring-offset-paper" : "hover:shadow-float",
                )}
              >
                <input type="radio" name="pair-trail" value={option.id} checked={checked} onChange={() => setTrailId(option.id)} className="sr-dot" />
                <span className="flex items-center justify-between gap-2">
                  <span className="eyebrow">
                    {option.minutes} min · {option.stops.length} stops
                  </span>
                  {checked ? <Icon name="check" size={18} className="text-rose" /> : null}
                </span>
                <span className="mt-2 block font-display text-xl">{option.name}</span>
                <span className="mt-1 block text-sm text-ink-soft">{option.blurb}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <ChoiceGroup<string>
        legend="2. Choose where to meet"
        options={MEETUPS.map((m) => ({ id: m.id, label: placeById(m.placeId)?.name ?? m.id }))}
        value={meetupId}
        onChange={setMeetupId}
        hint={meetup ? meetup.tip : "A landmark you both know. Never a live location."}
      />

      {trail ? (
        <div className="well">
          <p className="caption">The route, in order</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-ink">
            {trail.stops.map((stop) => (
              <li key={stop.placeId}>{stop.title}</li>
            ))}
          </ol>
        </div>
      ) : null}

      <Button variant="tone" onClick={create}>
        <Icon name="pair" size={18} />
        Create our code
      </Button>

      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        <span className="caption">or</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="max-w-xs space-y-3">
        <TextInput
          label="Join with a code"
          hint="Six characters, like GL-CA-7K, sent by the person who started the pair."
          value={code}
          onChange={(e) => setCode(e.target.value)}
          maxLength={8}
          placeholder="GL-CA-7K"
          autoComplete="off"
          className="uppercase"
        />
        <Button variant="secondary" onClick={join}>
          Join this pair
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* An active pair                                                      */
/* ------------------------------------------------------------------ */

function PairWalk({ pair }: { pair: Pair }) {
  const { state, update } = useStore();
  const origin = useOrigin();
  const toast = useToast();
  const copy = useCopy();
  const [ending, setEnding] = useState(false);

  const trail = TRAILS.find((t) => t.id === pair.trailId);
  const meetup = MEETUPS.find((m) => m.id === pair.meetupId);
  const meetupPlace = meetup ? placeById(meetup.placeId) : undefined;
  const link = `${origin}/connect?pair=${pair.code}`;
  const together = pair.iAmHere && pair.partnerHere;
  const total = trail?.stops.length ?? 0;
  const done = pair.doneStopIndexes.length;
  const nextStop = trail?.stops.findIndex((_, index) => !pair.doneStopIndexes.includes(index)) ?? 0;
  const demo = state?.profile.demoMode ?? false;

  const jumpTo = (id: string) => document.getElementById(id)?.scrollIntoView({ block: "center", behavior: "smooth" });

  const pins: MapPin[] = [];
  if (meetupPlace) {
    pins.push({ place: meetupPlace, label: `Meeting point: ${meetupPlace.name}`, active: !together, onSelect: () => jumpTo("pair-meet") });
  }
  trail?.stops.forEach((stop, index) => {
    const place = placeById(stop.placeId);
    if (place) {
      pins.push({
        place,
        label: `Stop ${index + 1}: ${stop.title}`,
        active: together && index === nextStop && done < total,
        onSelect: () => jumpTo(`pair-stop-${index}`),
      });
    }
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <aside className="space-y-3">
        <div className="card p-5 text-center">
          <p className="eyebrow">Your pair code</p>
          <p className="display num mt-1 tracking-[0.08em]">{pair.code}</p>
          <p className="mt-2 text-sm text-ink-soft">
            Share it with your partner. It carries the trail and the meeting point, so it works on a second phone without a network.
          </p>
          {origin ? (
            <div className="mt-4 flex flex-col items-center gap-2">
              <QrCode value={link} size={152} label={`Code that joins this pair: ${pair.code}`} />
              <p className="caption num break-all">{link}</p>
            </div>
          ) : null}
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => copy(link, "Pair link copied")} disabled={!origin}>
            <Icon name="copy" size={16} />
            Copy link
          </Button>
        </div>

        <div id="pair-meet" className="card scroll-mt-6 p-5">
          <Stamp look={together ? "ok" : "warn"}>{pairSummary(pair)}</Stamp>
          <p className="mt-3 font-medium">Meet at {meetupPlace?.name}</p>
          <p className="text-sm text-ink-soft">{meetup?.tip}</p>
          <p className="mt-3 text-sm text-ink-soft">
            {trail?.name} · about {trail?.minutes} minutes · {total} stops
          </p>
        </div>
      </aside>

      <div className="min-w-0 space-y-5">
        <ParkMap pins={pins} route={pairRoute(pair)} routeTone="#a8324f" caption="Map of the park with the meeting point and the trail joined by a dashed line" />

        <div className="card space-y-4 p-5 md:p-7">
          <div>
            <h3 className="text-xl">{done >= total && total > 0 ? "Trail complete" : together ? "You have found each other" : "Find each other first"}</h3>
            <p className="mt-1 text-sm text-ink-soft">Nobody&apos;s location is shared. Each of you says when you have reached the landmark.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant={pair.iAmHere ? "primary" : "tone"} aria-pressed={pair.iAmHere} onClick={() => update((s) => setPairHere(s, pair.id, !pair.iAmHere))}>
              <Icon name="pin" size={18} />
              {pair.iAmHere ? "You are at the meeting point" : "I&apos;m at the meeting point"}
            </Button>
            {demo && !pair.partnerHere ? (
              <Button variant="secondary" onClick={() => update((s) => simulatePartner(s, pair.id))}>
                <Icon name="sparkles" size={18} />
                Simulate partner arriving
              </Button>
            ) : null}
          </div>

          <p role="status" className="text-[15px] text-ink">
            {pair.partnerHere
              ? pair.partnerIsDemo
                ? "Your partner is at the meeting point (simulated)."
                : "Your partner says they are at the meeting point."
              : "Waiting for your partner to say they are there."}
          </p>

          <Progress value={total ? done / total : 0} label="Trail progress" />

          <ol className="space-y-3">
            {trail?.stops.map((stop, index) => {
              const from = index === 0 ? meetup?.placeId : trail.stops[index - 1]?.placeId;
              const guide = from ? walkGuide(from, stop.placeId) : null;
              const checked = pair.doneStopIndexes.includes(index);
              return (
                <li key={stop.placeId} id={`pair-stop-${index}`} className="scroll-mt-6 rounded-tile border border-line p-4">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-6 w-6 accent-rose"
                      checked={checked}
                      disabled={!together}
                      onChange={() => update((s) => togglePairStop(s, pair.id, index, total))}
                      aria-label={`Stop ${index + 1}, ${stop.title}`}
                    />
                    <span className="min-w-0">
                      <span className="caption block">
                        Stop {index + 1} of {total} · {placeById(stop.placeId)?.name}
                      </span>
                      <span className="block font-medium">{stop.title}</span>
                      <span className="block text-sm text-ink-soft">{stop.prompt}</span>
                      {guide ? (
                        <span className="mt-2 flex items-start gap-1.5 text-sm text-rose">
                          <Icon name="compass" size={16} className="mt-0.5 flex-none" />
                          {guide.text}
                        </span>
                      ) : null}
                    </span>
                  </label>
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <ButtonLink href="/signal?type=observation" variant="quiet">
              <Icon name="plus" size={18} />
              Add a comfort note
            </ButtonLink>
            <Button variant="quiet" onClick={() => setEnding(true)}>
              <Icon name="trash" size={18} />
              End this walk
            </Button>
          </div>
        </div>

        <Notice icon="info">Directions are worked out from the illustrated map, between landmarks. They are a rough guide, not turn-by-turn navigation.</Notice>
      </div>

      <ConfirmDialog
        open={ending}
        title="End this walk?"
        confirmLabel="End it"
        cancelLabel="Keep walking"
        danger
        onClose={() => setEnding(false)}
        onConfirm={() => {
          update((s) => removePair(s, pair.id));
          toast("Walk ended");
        }}
      >
        The pair code and the checklist are removed from this device. Your partner is not told.
      </ConfirmDialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function PairUp({ initialCode }: { initialCode: string }) {
  const { state } = useStore();
  const pair = state?.pairs[0] ?? null;

  return (
    <div data-tone="rose">
      <h2 id="pairup-title">PairUp: explore the park together</h2>
      <p className="lead mt-2 max-w-2xl">
        For two people who already know each other. Pick a trail and a meeting point, share one short code, find each other at the landmark, and
        walk. It is not a dating feature.
      </p>
      <div className="mt-6">{pair ? <PairWalk key={pair.id} pair={pair} /> : <PairSetup initialCode={initialCode} />}</div>
    </div>
  );
}
