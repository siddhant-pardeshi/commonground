"use client";
/**
 * SpaceFinder. How full each space is, how many seats it holds, and a booking
 * request that is checked before it is recorded.
 *
 * Nothing here talks to a venue's booking system. Availability is simulated
 * from each space's sample schedule plus requests on this device, and the page
 * says so wherever a status is shown.
 */
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { cancelBooking, requestBooking, visible } from "@/lib/actions";
import { addDays, fmtDate, fmtWindow, hourFractionInIndia, nowIso, plural, relativeDay, tidiedName, todayInIndia, uid } from "@/lib/format";
import { bookingReference, checkBooking, nextSevenDays, SPACE_STATE_LABELS, spaceStatus, type SpaceState, type SpaceStatus } from "@/lib/logic/spaces";
import { placeById } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { SPACE_FEATURES, SPACE_KINDS, type Booking, type Space, type SpaceFeature, type SpaceKind } from "@/lib/types";
import { Icon, type IconName } from "./icons";
import { ParkMap, type MapPin } from "./park-map";
import { Notice } from "./page";
import {
  Button,
  Chip,
  ChoiceGroup,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Ring,
  SampleTag,
  Select,
  Stamp,
  TextArea,
  TextInput,
  ViewSkeleton,
  useNow,
  useToast,
  type StampLook,
} from "./ui";

const KIND_ICON: Record<SpaceKind, IconName> = {
  study_room: "book",
  classroom: "layers",
  lab: "zap",
  meeting_room: "users",
  pavilion: "sun",
  hall: "building",
  cafe: "bench",
};

const STATE_ORDER: SpaceState[] = ["free", "filling", "full", "closed"];
const STATE_LOOK: Record<SpaceState, StampLook> = { free: "ok", filling: "warn", full: "danger", closed: "plain" };

const kindLabel = (kind: SpaceKind): string => SPACE_KINDS.find((k) => k.id === kind)?.label ?? kind;
const featureLabel = (feature: SpaceFeature): string => SPACE_FEATURES.find((f) => f.id === feature)?.label ?? feature;

/** "3 pm" from a whole hour. */
function hourLabel(hour: number): string {
  if (hour === 0) return "midnight";
  if (hour === 12) return "12 pm";
  return `${hour % 12} ${hour < 12 ? "am" : "pm"}`;
}

function openHours(space: Space): number[] {
  return Array.from({ length: space.closes - space.opens }, (_, i) => space.opens + i);
}

/** The quietest and the busiest hour in the sample schedule. */
function peakHours(space: Space): { quiet: number; busy: number } | null {
  const hours = openHours(space);
  if (!hours.length) return null;
  let quiet = hours[0];
  let busy = hours[0];
  for (const hour of hours) {
    if ((space.occupancy[hour] ?? 0) < (space.occupancy[quiet] ?? 0)) quiet = hour;
    if ((space.occupancy[hour] ?? 0) > (space.occupancy[busy] ?? 0)) busy = hour;
  }
  return { quiet, busy };
}

/* ------------------------------------------------------------------ */
/* One space                                                           */
/* ------------------------------------------------------------------ */

/** The sample schedule for the day, as bars, with the current hour picked out. */
function DayChart({ space, now }: { space: Space; now: Date }) {
  const current = Math.floor(hourFractionInIndia(now));
  const peaks = peakHours(space);
  return (
    <div>
      <div
        className="flex h-14 items-end gap-0.5"
        role="img"
        aria-label={
          peaks
            ? `Sample schedule: usually quiet at ${hourLabel(peaks.quiet)} and busiest at ${hourLabel(peaks.busy)}.`
            : "No schedule for today."
        }
      >
        {openHours(space).map((hour) => {
          const level = space.occupancy[hour] ?? 0;
          const tone = hour === current ? "bg-clay" : level >= 0.7 ? "bg-sky" : "bg-sky/40";
          return <span key={hour} className={`${tone} min-h-1 flex-1 rounded-t-sm`} style={{ height: `${Math.max(8, level * 100)}%` }} />;
        })}
      </div>
      <div className="num caption mt-1.5 flex justify-between">
        <span>{hourLabel(space.opens)}</span>
        {peaks ? <span>Quiet near {hourLabel(peaks.quiet)}</span> : null}
        <span>{hourLabel(space.closes)}</span>
      </div>
    </div>
  );
}

function SpaceCard({ space, status, now, onBook }: { space: Space; status: SpaceStatus; now: Date; onBook: () => void }) {
  const place = placeById(space.placeId);
  return (
    <article className="card flex flex-col gap-4 p-5" data-tone="sky" aria-labelledby={`space-${space.id}`}>
      <div className="flex items-start gap-3">
        <span className="tile">
          <Icon name={KIND_ICON[space.kind]} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`space-${space.id}`} className="text-xl leading-tight">
            {space.name}
          </h3>
          <p className="caption mt-0.5">
            {kindLabel(space.kind)} · {place?.name}
          </p>
        </div>
        {space.source === "sample" ? <SampleTag /> : null}
      </div>

      <div className="flex items-center gap-4">
        <Ring value={status.busy / space.capacity} size="4rem">
          {status.free}
          <span className="block text-[0.625rem] font-normal text-ink-soft">free</span>
        </Ring>
        <div className="min-w-0">
          <Stamp look={STATE_LOOK[status.state]}>{SPACE_STATE_LABELS[status.state]}</Stamp>
          <p className="num mt-1.5 text-[15px] text-ink">
            {status.isOpen ? `${status.busy} of ${space.capacity} seats taken` : `Seats ${space.capacity}`}
          </p>
          <p className="text-sm text-ink-soft">{status.outlook}</p>
          <p className="caption mt-1">From a sample schedule</p>
        </div>
      </div>

      <DayChart space={space} now={now} />

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div>
          <dt className="caption">Seats</dt>
          <dd className="num font-medium">{space.capacity}</dd>
        </div>
        <div>
          <dt className="caption">Open today</dt>
          <dd className="num font-medium">
            {space.opens} – {space.closes}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="caption">{place?.name}</dt>
          <dd className="text-ink-soft">{place?.hint}</dd>
        </div>
      </dl>

      {space.features.length ? (
        <div className="flex flex-wrap gap-1.5">
          {space.features.map((feature) => (
            <span key={feature} className="tag">
              {featureLabel(feature)}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-auto">
        {space.bookable ? (
          <Button variant="tone" className="w-full" onClick={onBook}>
            <Icon name="calendar" size={18} />
            Request seats
          </Button>
        ) : (
          <p className="well">First come, first served. This space cannot be requested.</p>
        )}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Booking request                                                     */
/* ------------------------------------------------------------------ */

interface Form {
  date: string;
  start: string;
  duration: string;
  partySize: string;
  name: string;
  purpose: string;
}

const DURATIONS = [
  { id: "30", label: "30 min" },
  { id: "60", label: "1 hour" },
  { id: "120", label: "2 hours" },
  { id: "180", label: "3 hours" },
];

/** Today's next whole hour, or tomorrow's opening hour once today has run out. */
function startingForm(space: Space, now: Date, firstName: string): Form {
  const today = todayInIndia(now);
  const nextHour = Math.floor(hourFractionInIndia(now)) + 1;
  const todayStillWorks = nextHour < space.closes;
  return {
    date: todayStillWorks ? today : addDays(today, 1),
    start: String(todayStillWorks ? Math.max(nextHour, space.opens) : space.opens),
    duration: "60",
    partySize: "1",
    name: firstName,
    purpose: "",
  };
}

function BookingDialog({
  space,
  bookings,
  firstName,
  now,
  onClose,
  onSubmitted,
}: {
  space: Space;
  bookings: Booking[];
  firstName: string;
  now: Date;
  onClose: () => void;
  onSubmitted: (booking: Booking) => void;
}) {
  const { update } = useStore();
  const [typed, setTyped] = useState<Partial<Form>>({});
  const [attempted, setAttempted] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);

  const today = todayInIndia(now);
  const currentHour = Math.floor(hourFractionInIndia(now));
  const form: Form = { ...startingForm(space, now, firstName), ...typed };
  const patch = (changes: Partial<Form>) => setTyped((t) => ({ ...t, ...changes }));

  // Today drops off the list once no bookable hour is left in it.
  const days = nextSevenDays(today).filter((day) => day !== today || space.closes - 1 > currentHour);
  const starts = openHours(space).filter((hour) => form.date !== today || hour > currentHour);
  const check = checkBooking(space, bookings, form.date, Number(form.start), Number(form.duration), Number(form.partySize), now);
  const showError = attempted && !check.ok;

  const submit = () => {
    if (!check.ok) {
      setAttempted(true);
      return;
    }
    const record: Booking = {
      id: uid("booking"),
      reference: bookingReference(),
      spaceId: space.id,
      date: form.date,
      start: Number(form.start),
      durationMin: Number(form.duration),
      partySize: Number(form.partySize),
      name: tidiedName(form.name) || "Guest",
      purpose: form.purpose.trim() || undefined,
      createdAt: nowIso(),
      status: "requested",
    };
    update((s) => requestBooking(s, record));
    setDone(record);
    onSubmitted(record);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={done ? "Request recorded" : `Request seats in ${space.name}`}
      description={done ? undefined : `${space.capacity} seats · open ${space.opens}–${space.closes} · ${placeById(space.placeId)?.name ?? ""}`}
      footer={
        done ? (
          <Button variant="tone" onClick={onClose} autoFocus>
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="tone" onClick={submit}>
              <Icon name="check" size={18} />
              Send request
            </Button>
          </>
        )
      }
    >
      {done ? (
        <div className="space-y-4" role="status">
          <p className="display num text-clay">{done.reference}</p>
          <dl className="grid gap-x-6 text-sm sm:grid-cols-2">
            <div className="flex justify-between gap-4 border-b border-line py-2.5">
              <dt className="text-ink-soft">Where</dt>
              <dd className="font-medium">{space.name}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line py-2.5">
              <dt className="text-ink-soft">When</dt>
              <dd className="num font-medium">
                {fmtDate(done.date)}, {fmtWindow(done.start, done.durationMin)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line py-2.5">
              <dt className="text-ink-soft">Seats</dt>
              <dd className="num font-medium">{plural(done.partySize, "person", "people")}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line py-2.5">
              <dt className="text-ink-soft">Name</dt>
              <dd className="font-medium">{done.name}</dd>
            </div>
          </dl>
          <Notice icon="info">
            This request is recorded on this device only. The venue has not been told, so the seats are not held. Ask at the
            desk and quote the reference.
          </Notice>
        </div>
      ) : (
        <div className="space-y-5">
          <ChoiceGroup
            legend="Day"
            options={days.map((day) => ({ id: day, label: `${relativeDay(day, today)}, ${fmtDate(day)}` }))}
            value={form.date}
            onChange={(date) => patch({ date })}
          />
          <ChoiceGroup legend="Start" options={starts.map((hour) => ({ id: String(hour), label: hourLabel(hour) }))} value={form.start} onChange={(start) => patch({ start })} />
          <ChoiceGroup legend="For how long" options={DURATIONS} value={form.duration} onChange={(duration) => patch({ duration })} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextInput
              label="How many seats"
              type="number"
              inputMode="numeric"
              min={1}
              max={space.capacity}
              value={form.partySize}
              onChange={(e) => patch({ partySize: e.target.value })}
              error={showError ? check.reason : undefined}
            />
            <TextInput label="Name for the request" hint="A first name is enough." value={form.name} onChange={(e) => patch({ name: e.target.value })} maxLength={24} />
          </div>
          <TextArea label="What is it for (optional)" value={form.purpose} onChange={(e) => patch({ purpose: e.target.value })} maxLength={160} />

          <p className={check.ok ? "well" : "notice"} role="status">
            {check.ok
              ? `${plural(check.freeAtTime, "seat")} look free across that time, on the sample schedule.`
              : check.reason ?? "Check the details above."}
          </p>
          <Notice icon="info">A request is recorded on this device only. The venue is not told and no seats are held.</Notice>
        </div>
      )}
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* The page view                                                       */
/* ------------------------------------------------------------------ */

export function SpacesView() {
  const { state, update } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const now = useNow(30_000);
  const toast = useToast();

  const [stateFilter, setStateFilter] = useState<"all" | SpaceState>("all");
  const [kind, setKind] = useState("");
  const [features, setFeatures] = useState<SpaceFeature[]>([]);
  const [place, setPlace] = useState("");
  const [booking, setBooking] = useState<Space | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [justSubmitted, setJustSubmitted] = useState<string | null>(null);

  if (!state || !now) {
    return (
      <div className="shell mt-8" data-tone="sky">
        <ViewSkeleton lines={4} />
      </div>
    );
  }

  const spaces = visible(state.spaces, state.profile.demoMode);
  const statuses = new Map(spaces.map((space) => [space.id, spaceStatus(space, state.bookings, now)]));

  // A link can ask for the booking sheet straight away.
  const linkId = params.get("space");
  const openFromLink = linkId ? spaces.find((s) => s.id === linkId) : params.get("book") === "1" ? spaces.find((s) => s.bookable) : undefined;
  const open = booking ?? openFromLink;

  const shown = spaces
    .filter((space) => {
      const status = statuses.get(space.id);
      return (
        (!status || stateFilter === "all" || status.state === stateFilter) &&
        (kind === "" || space.kind === kind) &&
        features.every((f) => space.features.includes(f)) &&
        (place === "" || space.placeId === place)
      );
    })
    .toSorted((a, b) => {
      const rank = (space: Space) => STATE_ORDER.indexOf(statuses.get(space.id)?.state ?? "closed");
      return rank(a) - rank(b) || b.capacity - a.capacity;
    });

  const countFor = (value: SpaceState): number => spaces.filter((space) => statuses.get(space.id)?.state === value).length;

  const byPlace = new Map<string, number>();
  for (const space of spaces) byPlace.set(space.placeId, (byPlace.get(space.placeId) ?? 0) + 1);
  const pins: MapPin[] = [];
  for (const [placeId, count] of byPlace) {
    const target = placeById(placeId);
    if (!target) continue;
    pins.push({
      place: target,
      count,
      label: `${target.name}: ${plural(count, "space")}`,
      active: place === placeId,
      onSelect: () => setPlace(place === placeId ? "" : placeId),
    });
  }

  const myBookings = state.bookings;
  const freeNow = countFor("free");

  const closeSheet = () => {
    setBooking(null);
    if (params.get("book") || linkId) router.replace("/spaces", { scroll: false });
  };

  return (
    <div data-tone="sky">
      <div className="shell mt-8 space-y-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">Right now</p>
            <p className="num text-3xl text-ink">
              {plural(freeNow, "space")} with seats free
              <span className="ml-2 text-base font-normal text-ink-soft">at {now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}, Pune</span>
            </p>
          </div>
          <p className="max-w-md">
            <Stamp look="sample">Sample availability</Stamp>
            <span className="caption ml-2">Worked out from sample schedules. Not a live feed from any venue.</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by how full a space is">
          <Chip pressed={stateFilter === "all"} onClick={() => setStateFilter("all")}>
            All {spaces.length}
          </Chip>
          {STATE_ORDER.map((value) => (
            <Chip key={value} pressed={stateFilter === value} onClick={() => setStateFilter(value)}>
              {SPACE_STATE_LABELS[value]}
              <span className="num opacity-80">{countFor(value)}</span>
            </Chip>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <Select
            label="Kind of space"
            className="w-full sm:w-56"
            options={[{ id: "", label: "All kinds" }, ...SPACE_KINDS]}
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          />
          <div className="field w-full sm:w-auto">
            <span className="label" id="spaces-features">
              Must have
            </span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="spaces-features">
              {SPACE_FEATURES.map((feature) => (
                <Chip
                  key={feature.id}
                  pressed={features.includes(feature.id)}
                  onClick={() => setFeatures((list) => (list.includes(feature.id) ? list.filter((f) => f !== feature.id) : [...list, feature.id]))}
                >
                  {feature.label}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="shell mt-6 grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="hidden lg:block">
          <div className="sticky top-6 space-y-3">
            <ParkMap
              compact
              pins={pins}
              caption="Map of the park showing where the listed spaces are"
              routeTone="#33688a"
            />
            <p className="caption">Choose a pin to see only the spaces in that building.</p>
          </div>
        </div>

        <div className="min-w-0">
          {shown.length ? (
            <ul className="grid gap-4 md:grid-cols-2">
              {shown.map((space) => (
                <li key={space.id}>
                  <SpaceCard space={space} status={statuses.get(space.id) ?? spaceStatus(space, state.bookings, now)} now={now} onBook={() => setBooking(space)} />
                </li>
              ))}
            </ul>
          ) : spaces.length ? (
            <EmptyState icon="search" title="Nothing matches those filters" action={<Button variant="secondary" onClick={() => { setStateFilter("all"); setKind(""); setFeatures([]); setPlace(""); }}>Clear filters</Button>}>
              Try fewer requirements, or include spaces that are filling up.
            </EmptyState>
          ) : (
            <EmptyState icon="door" title="No spaces to show">
              Sample spaces are hidden right now. Turn on sample content in your profile to see them.
            </EmptyState>
          )}
        </div>
      </div>

      <section className="shell mt-12" aria-labelledby="requests-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="requests-title">Your requests</h2>
            <p className="mt-1.5 text-[15px] text-ink-soft">Recorded on this device. Nothing has been sent to a venue.</p>
          </div>
          {myBookings.length ? <p className="caption">Newest first</p> : null}
        </div>
        {myBookings.length ? (
          <ul className="mt-5 space-y-3">
            {myBookings.map((item) => {
              const space = state.spaces.find((s) => s.id === item.spaceId);
              return (
                <li
                  key={item.id}
                  className={`card flex flex-wrap items-center gap-x-4 gap-y-2 p-4 ${item.id === justSubmitted ? "ring-2 ring-sky ring-offset-2 ring-offset-paper" : ""}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {space?.name ?? "A space"}
                      <span className="num ml-2 text-clay">{item.reference}</span>
                    </p>
                    <p className="num text-sm text-ink-soft">
                      {fmtDate(item.date)}, {fmtWindow(item.start, item.durationMin)} · {plural(item.partySize, "seat")}
                      {item.purpose ? ` · ${item.purpose}` : ""}
                    </p>
                  </div>
                  <Stamp look={item.status === "requested" ? "tone" : "plain"}>{item.status === "requested" ? "Requested" : "Cancelled"}</Stamp>
                  {item.status === "requested" ? (
                    <Button variant="quiet" size="sm" onClick={() => setCancelling(item)}>
                      Cancel request
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="card mt-5">
            <EmptyState icon="calendar" title="No requests yet">
              Choose a space and request seats. The request, with its reference, will be listed here.
            </EmptyState>
          </div>
        )}
      </section>

      {open ? (
        <BookingDialog
          key={open.id}
          space={open}
          bookings={state.bookings}
          firstName={state.profile.firstName}
          now={now}
          onClose={closeSheet}
          onSubmitted={(record) => {
            setJustSubmitted(record.id);
            toast(`Request ${record.reference} recorded on this device`);
            document.getElementById("requests-title")?.scrollIntoView({ block: "start", behavior: "smooth" });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this request?"
        confirmLabel="Cancel the request"
        cancelLabel="Keep it"
        danger
        onClose={() => setCancelling(null)}
        onConfirm={() => {
          if (cancelling) {
            update((s) => cancelBooking(s, cancelling.id));
            toast(`Request ${cancelling.reference} cancelled`);
          }
        }}
      >
        {cancelling
          ? `Request ${cancelling.reference} will be marked as cancelled on this device. The seats were never held with the venue.`
          : null}
      </ConfirmDialog>
    </div>
  );
}
