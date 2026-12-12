"use client";
/**
 * The home dashboard: a welcome, a role switcher that changes what comes
 * first, today's numbers, and one way in to each module.
 */
import Link from "next/link";
import { impact, updateProfile, visible } from "@/lib/actions";
import { fmtINR, plural } from "@/lib/format";
import { listingCounts } from "@/lib/logic/lostfound";
import { spaceStatus } from "@/lib/logic/spaces";
import { useStore } from "@/lib/store";
import { ROLES, type Role } from "@/lib/types";
import { Icon, type IconName } from "./icons";
import { useAddSignal } from "./layout";
import { SampleNotice } from "./page";
import { Button, CountUp, SampleTag, Select, ViewSkeleton, useNow } from "./ui";

/** Opens the sheet that lists every kind of signal. */
export function AddSignalButton() {
  const addSignal = useAddSignal();
  return (
    <Button variant="accent" onClick={addSignal}>
      <Icon name="plus" size={18} />
      Add a local signal
    </Button>
  );
}

interface CardSpec {
  href: string;
  eyebrow: string;
  title: string;
  text: string;
  icon: IconName;
  tone: string;
  cta: string;
}

/** A whole card that is one link. */
function ActionCard({ card }: { card: CardSpec }) {
  return (
    <Link href={card.href} className="card flex h-full flex-col gap-3 p-5 transition-shadow hover:shadow-float" data-tone={card.tone}>
      <span className="flex items-center justify-between gap-3">
        <span className="tile">
          <Icon name={card.icon} size={22} />
        </span>
        <span className="eyebrow text-right">{card.eyebrow}</span>
      </span>
      <span className="mt-2 font-display text-2xl text-ink">{card.title}</span>
      <span className="text-sm text-ink-soft">{card.text}</span>
      <span className="mt-auto flex items-center gap-2 pt-2 text-[15px] font-medium text-[var(--tone)]">
        {card.cta}
        <Icon name="arrow-right" size={18} />
      </span>
    </Link>
  );
}

function Stat({ label, value, format }: { label: string; value: number; format?: (n: number) => string }) {
  return (
    <div className="rounded-tile border border-line bg-surface p-4">
      <dt className="caption">{label}</dt>
      <dd className="num mt-1 font-display text-3xl text-ink">
        <CountUp value={value} format={format} />
      </dd>
    </div>
  );
}

/** What comes first for each role. The rest stays one tap away below. */
const PRIMARY_BY_ROLE: Record<Role, string[]> = {
  buyer: ["buy", "space", "care"],
  supplier: ["quote", "meet", "care"],
  visitor: ["care", "space", "meet"],
  steward: ["issue", "care", "meet"],
  attendee: ["meet", "care", "buy"],
  organizer: ["meet", "buy", "care"],
};

export function HomeView() {
  const { state, update } = useStore();
  const now = useNow(60_000);

  if (!state) {
    return (
      <section className="shell mt-12" aria-busy="true" aria-label="Loading what is saved on this device">
        <ViewSkeleton lines={4} />
      </section>
    );
  }

  const demo = state.profile.demoMode;
  const totals = impact(state);
  const found = listingCounts(visible(state.listings, demo));
  const spaces = visible(state.spaces, demo);
  const live = now ? spaces.map((space) => spaceStatus(space, state.bookings, now)) : [];
  const openSpaces = live.filter((status) => status.isOpen);
  const seatsFree = openSpaces.reduce((sum, status) => sum + status.free, 0);

  const cards: Record<string, () => CardSpec> = {
    buy: () => ({
      href: "/buy",
      eyebrow: "SupplyCircle",
      title: "Buy together, pay less",
      icon: "cart",
      tone: "moss",
      cta: "See the circles",
      text: demo
        ? `${fmtINR(totals.saving)} estimated saving across the open circles. Interest only: never a payment.`
        : "Start a co-buy, compare supplier quotes and pledge a quantity. Interest only, never a payment.",
    }),
    care: () => ({
      href: "/places",
      eyebrow: "Parkability + CivicSignal",
      title: "Know the park as neighbours do",
      icon: "leaf",
      tone: "clay",
      cta: "Open Places",
      text: `${plural(totals.observations, "access note")} · ${plural(totals.issuesReady, "open report")}. Community guidance, never a certification.`,
    }),
    meet: () => ({
      href: "/connect",
      eyebrow: "Touch Grass Together + PairUp",
      title: "Meet and act",
      icon: "users",
      tone: "plum",
      cta: "Open Connect",
      text: `${plural(totals.people, "person", "people")} around today. A ten-minute circle, or a trail with someone you know.`,
    }),
    space: () => ({
      href: "/spaces",
      eyebrow: "SpaceFinder",
      title: "Find a free seat",
      icon: "door",
      tone: "teal",
      cta: "Open Spaces",
      text: now ? `${plural(seatsFree, "seat")} free across ${plural(openSpaces.length, "open space")}, from today's schedule.` : "Checking how full each space is.",
    }),
    found: () => ({
      href: "/found",
      eyebrow: "FindIt",
      title: "Lost and found",
      icon: "key",
      tone: "rose",
      cta: "Open FindIt",
      text: `${found.lost} lost · ${found.found} found · ${found.returned} returned. Matches with reasons; claims with a kept-back detail.`,
    }),
    quote: () => ({
      href: "/buy#quotes-title",
      eyebrow: "For suppliers",
      title: "Put your quote on the table",
      icon: "building",
      tone: "cobalt",
      cta: "Add a quote",
      text: "Name a price and a minimum. Cafes see it side by side with every other supplier's.",
    }),
    issue: () => ({
      href: "/signal?type=issue",
      eyebrow: "CivicSignal",
      title: "Report an issue",
      icon: "flag",
      tone: "clay",
      cta: "Start a report",
      text: "What you saw, a suggested action, and a share text in English and Marathi. Not an official complaint.",
    }),
  };

  const primaryKeys = PRIMARY_BY_ROLE[state.profile.role];
  const moreKeys = ["space", "found"].filter((key) => !primaryKeys.includes(key));

  return (
    <div data-tone="forest">
      <section className="shell mt-12" aria-labelledby="welcome-title">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">Welcome</p>
            <h2 id="welcome-title" className="mt-1">
              Hello, {state.profile.firstName}.
            </h2>
            <p className="lead mt-1.5 max-w-xl">What can we act on today?</p>
          </div>
          <Select
            label="I'm here as"
            className="w-full md:w-80"
            options={ROLES}
            value={state.profile.role}
            onChange={(e) => update((s) => updateProfile(s, { role: e.target.value as Role }))}
          />
        </div>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {primaryKeys.map((key) => (
            <li key={key}>
              <ActionCard card={cards[key]()} />
            </li>
          ))}
        </ul>
      </section>

      <section className="shell mt-6" aria-label="More to do">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {moreKeys.map((key) => (
            <li key={key}>
              <ActionCard card={cards[key]()} />
            </li>
          ))}
          <li>
            <Link href="/report" className="card flex h-full flex-col gap-3 bg-ink p-5 text-paper transition-shadow hover:shadow-float">
              <span className="flex items-center justify-between gap-3">
                <span className="tile" style={{ background: "var(--color-ember)", color: "var(--color-night)" }}>
                  <Icon name="chart" size={22} />
                </span>
                <span className="eyebrow text-cream">Build report</span>
              </span>
              <span className="mt-2 font-display text-2xl">The whole story, in one animated page</span>
              <span className="text-sm text-cream">The day it was built, the eight modules, what is real, and the code.</span>
              <span className="mt-auto flex items-center gap-2 pt-2 text-[15px] font-medium text-gold">
                Open the report
                <Icon name="arrow-right" size={18} />
              </span>
            </Link>
          </li>
        </ul>
      </section>

      <section className="shell mt-12" aria-labelledby="impact-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="impact-title">Today, on this device</h2>
            <p className="mt-1.5 text-[15px] text-ink-soft">Worked out from the pledges, notes, reports and circles that are here right now.</p>
          </div>
          {demo ? <SampleTag /> : null}
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Estimated group saving" value={totals.saving} format={(n) => fmtINR(n)} />
          <Stat label="Access notes" value={totals.observations} />
          <Stat label="Open reports" value={totals.issuesReady} />
          <Stat label="People ready to act" value={totals.people} />
        </dl>
        <p className="caption mt-3">
          The saving is an estimate against stated reference prices, for circles that have reached a minimum. It is not money anyone has spent.
          {demo ? " It includes sample content." : ""}
        </p>
      </section>

      <div className="shell mt-8">
        <SampleNotice />
      </div>
    </div>
  );
}
