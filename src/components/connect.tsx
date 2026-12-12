"use client";
/**
 * Touch Grass Together. Opt-in, first names only, bounded to the venue.
 * Matching is a fixed scoring table, and every group comes with the reasons
 * it was suggested. Nothing here reads a location or a contact detail.
 */
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { addEvent, joinCircle, leaveCircle, raiseConcern, saveCircle, visible } from "@/lib/actions";
import { fmtDate } from "@/lib/format";
import { CODE_OF_CONDUCT, matchCircle } from "@/lib/logic/connect";
import { useStore } from "@/lib/store";
import { ENERGIES, INTENTS, SKILLS, type Energy, type Intent, type JoinIntent, type Mission, type ParkEvent } from "@/lib/types";
import { Icon } from "./icons";
import { Notice, SampleNotice } from "./page";
import { PairUp } from "./pairup";
import {
  Avatar,
  Button,
  ButtonLink,
  ChoiceGroup,
  ConfirmDialog,
  Dialog,
  MultiChoice,
  QrCode,
  SampleTag,
  Select,
  TextArea,
  TextInput,
  ViewSkeleton,
  useCopy,
  useOrigin,
  useToast,
} from "./ui";

const SKILL_OPTIONS = SKILLS.map((id) => ({ id, label: id[0].toUpperCase() + id.slice(1) }));
const intentLabel = (value: Intent): string => INTENTS.find((o) => o.id === value)?.label ?? value;
const energyLabel = (value: Energy): string => ENERGIES.find((o) => o.id === value)?.label ?? value;

/** "4 pm" from a whole hour. */
function ampm(hour: number): string {
  if (hour === 12) return "12 pm";
  if (hour === 0) return "12 am";
  return `${hour % 12} ${hour < 12 ? "am" : "pm"}`;
}

/* ------------------------------------------------------------------ */
/* Joining                                                             */
/* ------------------------------------------------------------------ */

interface JoinFields {
  firstName: string;
  intent: Intent | "";
  energy: Energy | "";
  skills: string[];
  consent: boolean;
}

function JoinForm({ event, firstName, isTour }: { event: ParkEvent; firstName: string; isTour: boolean }) {
  const { update } = useStore();
  const toast = useToast();
  const [form, setForm] = useState<JoinFields>({ firstName, intent: "", energy: "", skills: [], consent: false });
  const [errors, setErrors] = useState<string[]>([]);
  const patch = (changes: Partial<JoinFields>) => setForm((f) => ({ ...f, ...changes }));

  const submit = () => {
    const problems: string[] = [];
    if (!form.firstName.trim()) problems.push("Add a first name. Only a first name.");
    if (!form.intent) problems.push("Choose what you came for.");
    if (!form.energy) problems.push("Choose your energy.");
    if (!form.consent) problems.push("Agree to the code of conduct to join.");
    setErrors(problems);
    if (problems.length) return;
    update((s) =>
      joinCircle(
        s,
        { eventId: event.id, firstName: form.firstName, intent: form.intent as Intent, energy: form.energy as Energy, skills: form.skills, consent: true },
        isTour ? "circle" : undefined,
      ),
    );
    toast("You are in the circle");
  };

  return (
    <div className="space-y-5">
      {errors.length ? (
        <div role="alert">
          <Notice icon="alert">{errors.join(" ")}</Notice>
        </div>
      ) : null}

      <TextInput label="First name" hint="Only ever a first name. No surname, number or handle." value={form.firstName} onChange={(e) => patch({ firstName: e.target.value })} maxLength={24} autoComplete="given-name" />
      <ChoiceGroup<Intent | ""> legend="What did you come for" options={INTENTS} value={form.intent} onChange={(intent) => patch({ intent })} />
      <MultiChoice legend="What you are good at (optional)" options={SKILL_OPTIONS} value={form.skills} onChange={(skills) => patch({ skills })} hint="Shared skills are one of the reasons two people are put together." />
      <ChoiceGroup<Energy | ""> legend="Your energy right now" options={ENERGIES} value={form.energy} onChange={(energy) => patch({ energy })} hint="Quiet means quiet. Nobody has to explain a one-word answer." />

      <div>
        <p className="label">Code of conduct</p>
        <ol className="well mt-1.5 list-decimal space-y-1.5 pl-6 text-ink">
          {CODE_OF_CONDUCT.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
        <label className="mt-3 flex cursor-pointer items-start gap-3 text-[15px]">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-plum" checked={form.consent} onChange={(e) => patch({ consent: e.target.checked })} />
          <span>I agree to the code of conduct, and I am joining by choice.</span>
        </label>
      </div>

      <Button variant="tone" onClick={submit}>
        Join the circle
        <Icon name="arrow-right" size={18} />
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The circle                                                          */
/* ------------------------------------------------------------------ */

function MemberCard({ person, mine, onReport, onBlock }: { person: JoinIntent; mine: boolean; onReport: () => void; onBlock: () => void }) {
  return (
    <article className="card p-4">
      <div className="flex items-start gap-3">
        <Avatar name={person.firstName} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {person.firstName}
            {mine ? <span className="caption ml-2">you</span> : null}
          </p>
          <p className="text-sm text-ink-soft">{intentLabel(person.intent)}</p>
          <p className="caption">{energyLabel(person.energy)}</p>
        </div>
        {person.source === "sample" ? <SampleTag /> : null}
      </div>
      {person.skills.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {person.skills.map((skill) => (
            <span key={skill} className="tag">
              {skill}
            </span>
          ))}
        </div>
      ) : null}
      {mine ? null : (
        <div className="mt-3 flex flex-wrap gap-1">
          <Button size="sm" variant="quiet" onClick={onReport}>
            <Icon name="flag" size={16} />
            Report
          </Button>
          <Button size="sm" variant="quiet" onClick={onBlock}>
            <Icon name="block" size={16} />
            Block
          </Button>
        </div>
      )}
    </article>
  );
}

/** The mission's steps. `editable` turns them into a checklist once the group has started. */
function MissionCard({ mission, editable, done, onToggle }: { mission: Mission; editable: boolean; done: number[]; onToggle: (index: number) => void }) {
  return (
    <div className="rounded-tile bg-plum-tint p-5" data-tone="plum">
      <p className="eyebrow">Your ten-minute mission</p>
      <h3 className="mt-1 text-xl">{mission.title}</h3>
      <ol className="mt-3 space-y-2">
        {mission.steps.map((step, index) => (
          <li key={step} className="flex items-start gap-3 text-[15px]">
            {editable ? (
              <input type="checkbox" className="mt-1 h-5 w-5 accent-plum" checked={done.includes(index)} onChange={() => onToggle(index)} aria-label={`Step ${index + 1}: ${step}`} />
            ) : (
              <span className="num mt-0.5 w-5 text-plum" aria-hidden="true">
                {index + 1}.
              </span>
            )}
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function CircleBody({ event, isTour }: { event: ParkEvent; isTour: boolean }) {
  const { state, update } = useStore();
  const toast = useToast();
  const origin = useOrigin();
  const copy = useCopy();
  const [reporting, setReporting] = useState<JoinIntent | null>(null);
  const [blocking, setBlocking] = useState<JoinIntent | null>(null);
  const [note, setNote] = useState("");
  const [doneSteps, setDoneSteps] = useState<number[]>([]);
  if (!state) return null;

  const demo = state.profile.demoMode;
  const everyone = visible(state.intents, demo);
  const me = everyone.find((i) => i.mine && i.eventId === event.id && !i.left);
  const others = everyone.filter((i) => !i.mine && i.eventId === event.id);
  const group = me ? (state.groups.find((g) => g.status === "proposed" && g.memberIds.includes(me.id)) ?? null) : null;
  const proposal = me && !group ? matchCircle(me, others, state.profile.blockedIds) : null;
  const byId = (id: string): JoinIntent | undefined => everyone.find((i) => i.id === id);

  if (!me) return <JoinForm event={event} firstName={state.profile.firstName} isTour={isTour} />;

  const leave = () => {
    update(leaveCircle);
    toast("You have left the circle");
  };

  const actionsFor = (person: JoinIntent) => ({
    onReport: () => {
      setNote("");
      setReporting(person);
    },
    onBlock: () => setBlocking(person),
  });

  const people = (ids: string[]): JoinIntent[] => ids.map(byId).filter((p): p is JoinIntent => Boolean(p));
  const missing = (ids: string[]): string[] =>
    ids.filter((id) => {
      const person = byId(id);
      return !person || person.left;
    });

  if (group) {
    const gone = missing(group.memberIds);
    return (
      <div className="space-y-5">
        <p className="notice" role="status">
          <Icon name="check" size={18} />
          <span>
            <span className="font-medium text-ink">Your circle for the next {group.mission.minutes} minutes. </span>
            Find a spot inside the venue and start with the mission.
          </span>
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {people(group.memberIds).map((person) => (
            <li key={person.id}>
              <MemberCard person={person} mine={person.id === me.id} {...actionsFor(person)} />
            </li>
          ))}
        </ul>
        {gone.length ? (
          <Notice icon="info">
            {pluralPeople(gone.length)} {gone.length === 1 ? "has" : "have"} left the circle. You can leave too, or carry on with whoever is left.
          </Notice>
        ) : null}
        <MissionCard
          mission={group.mission}
          editable
          done={doneSteps}
          onToggle={(index) => setDoneSteps((d) => (d.includes(index) ? d.filter((i) => i !== index) : [...d, index]))}
        />
        <p className="caption">For now the circle lives on this device only. Show this screen to the others.</p>
        <Button variant="secondary" onClick={leave}>
          <Icon name="logout" size={18} />
          Leave the circle
        </Button>

        <ConcernDialogs reporting={reporting} blocking={blocking} note={note} setNote={setNote} close={() => { setReporting(null); setBlocking(null); }} />
      </div>
    );
  }

  if (proposal) {
    return (
      <div className="space-y-5">
        <h3 className="text-xl">A circle is ready when you are</h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {proposal.members.map((person) => (
            <li key={person.id}>
              <MemberCard person={person} mine={person.id === me.id} {...actionsFor(person)} />
            </li>
          ))}
        </ul>
        <div className="well">
          <p className="caption">Why this group</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-ink">
            {proposal.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
        <MissionCard mission={proposal.mission} editable={false} done={[]} onToggle={() => undefined} />
        <p className="caption">
          Matching is a fixed scoring table, run on this device. It uses what people chose here and nothing else: no location, no contact details.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="tone"
            onClick={() => {
              update((s) => saveCircle(s, proposal, isTour ? "circle" : undefined));
              toast("Circle started");
            }}
          >
            <Icon name="users" size={18} />
            Sit down together
          </Button>
          <Button variant="secondary" onClick={leave}>
            Not now, leave
          </Button>
        </div>

        <ConcernDialogs reporting={reporting} blocking={blocking} note={note} setNote={setNote} close={() => { setReporting(null); setBlocking(null); }} />
      </div>
    );
  }

  // Nobody clears the bar, or everyone who did is blocked.
  const link = `${origin}/connect`;
  return (
    <div className="space-y-5">
      <div className="card flex flex-col items-center gap-4 p-6 text-center">
        <span className="tile">
          <Icon name="users" size={22} />
        </span>
        <div>
          <p className="font-display text-xl">Nobody here makes a good group just now</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-soft">
            {others.length
              ? "The people here right now did not make a good group with you. Invite two people: once they join, they are matched with you straight away."
              : "Sample participants are hidden, and nobody else has joined on this device. Invite two people to join."}
          </p>
        </div>
        {origin ? <QrCode value={link} size={150} label="Code that opens this page" /> : null}
        <Button variant="secondary" onClick={() => copy(link, "Invite link copied")} disabled={!origin}>
          <Icon name="link" size={18} />
          Copy invite link
        </Button>
      </div>
      <Button variant="secondary" onClick={leave}>
        Leave the circle
      </Button>
    </div>
  );
}

function pluralPeople(count: number): string {
  return count === 1 ? "One person" : `${count} people`;
}

/** Report reaches the hosts (kept on this device in the demo); block also stops matching. */
function ConcernDialogs({
  reporting,
  blocking,
  note,
  setNote,
  close,
}: {
  reporting: JoinIntent | null;
  blocking: JoinIntent | null;
  note: string;
  setNote: (note: string) => void;
  close: () => void;
}) {
  const { update } = useStore();
  const toast = useToast();
  return (
    <>
      <Dialog
        open={reporting !== null}
        onClose={close}
        title={reporting ? `Report ${reporting.firstName}` : "Report"}
        description="Reports go to the hosts. For now they are kept on this device."
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              variant="tone"
              onClick={() => {
                if (reporting) {
                  update((s) => raiseConcern(s, "report", reporting.id, note));
                  toast("Report noted on this device");
                }
                close();
              }}
            >
              Send report
            </Button>
          </>
        }
      >
        <TextArea label="What happened (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
        <p className="caption mt-2">You can also simply walk away. Nobody has to stay or explain.</p>
      </Dialog>

      <ConfirmDialog
        open={blocking !== null}
        title={blocking ? `Block ${blocking.firstName}?` : "Block"}
        confirmLabel="Block them"
        cancelLabel="No, go back"
        danger
        onClose={close}
        onConfirm={() => {
          if (blocking) {
            update((s) => raiseConcern(s, "block", blocking.id));
            toast("Blocked. You will not be matched with them.");
          }
        }}
      >
        They will not be matched with you again. They are not told. Blocking can be undone from your profile.
      </ConfirmDialog>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* An event, when the sample one is switched off                       */
/* ------------------------------------------------------------------ */

const HOURS = Array.from({ length: 15 }, (_, i) => 8 + i);

function EventForm() {
  const { state, update } = useStore();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [starts, setStarts] = useState("16");
  const [ends, setEnds] = useState("19");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!state) return;
    const next = addEvent(state, { title, date, starts: Number(starts), ends: Number(ends) });
    if (next === state) {
      setError("Give the event a title and a date, and an end time after the start.");
      return;
    }
    update(() => next);
    toast("Event added on this device");
  };

  return (
    <div className="space-y-5">
      <EmptyLine />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextInput label="Event title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className="sm:col-span-2" />
        <TextInput label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Select label="From" options={HOURS.map((h) => ({ id: String(h), label: ampm(h) }))} value={starts} onChange={(e) => setStarts(e.target.value)} />
        <Select label="Until" options={HOURS.map((h) => ({ id: String(h), label: ampm(h) }))} value={ends} onChange={(e) => setEnds(e.target.value)} />
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <Button variant="tone" onClick={submit}>
        Add the event
      </Button>
    </div>
  );
}

function EmptyLine() {
  return (
    <p className="lead">
      No event is running here yet. Add one, then join its circle.
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* The page view                                                       */
/* ------------------------------------------------------------------ */

export function ConnectView() {
  const { state } = useStore();
  const params = useSearchParams();
  if (!state) {
    return (
      <div className="shell mt-8" data-tone="plum">
        <ViewSkeleton lines={4} />
      </div>
    );
  }

  const event = visible(state.events, state.profile.demoMode)[0] ?? null;
  const isTour = params.get("tour") === "1";

  return (
    <div data-tone="plum" className="space-y-16 pb-4">
      <section className="shell mt-8" aria-labelledby="circle-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="circle-title">The circle</h2>
          <ButtonLink href="/profile" variant="quiet" size="sm">
            <Icon name="shield" size={16} />
            Who can match with me
          </ButtonLink>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
          <div className="card p-5 md:p-7">
            {event ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="eyebrow">Today at the venue</p>
                    <h3 className="mt-1 text-2xl">{event.title}</h3>
                    <p className="num mt-1 text-sm text-ink-soft">
                      {fmtDate(event.date)} · {ampm(event.starts)} – {ampm(event.ends)}
                    </p>
                    <p className="text-sm text-ink-soft">{event.venue}</p>
                  </div>
                  {event.source === "sample" ? <SampleTag /> : null}
                </div>
                {isTour ? (
                  <p className="notice mt-4">
                    <Icon name="sparkles" size={18} />
                    <span>
                      <span className="font-medium text-ink">Tour scenario. </span>
                      The other participants below are sample people.
                    </span>
                  </p>
                ) : null}
                <div className="mt-6 border-t border-line pt-6">
                  <CircleBody event={event} isTour={isTour} />
                </div>
              </>
            ) : (
              <EventForm />
            )}
          </div>

          <aside className="space-y-3">
            <Notice icon="shield">
              Opt-in and first names only. Meet inside the venue, anyone can leave at any time, and this is not a dating feature.
            </Notice>
            <SampleNotice>Participants marked Sample are examples. With sample content off, only people who joined on this device are listed.</SampleNotice>
          </aside>
        </div>
      </section>

      <section className="shell" aria-labelledby="pairup-title">
        <PairUp key={params.get("pair") ?? ""} initialCode={params.get("pair") ?? ""} />
      </section>
    </div>
  );
}
