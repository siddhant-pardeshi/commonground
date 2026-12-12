import Link from "next/link";
import { HomeView } from "@/components/home";
import { AddSignalButton } from "@/components/home";
import { Icon, type IconName } from "@/components/icons";
import { ParkMap, type MapPin } from "@/components/park-map";
import { ButtonLink } from "@/components/ui";
import { PLACES } from "@/lib/seed";

const HERO_PLACES = ["main-gate", "garden-loop", "cafe-entrance", "lake-path", "park-pavilion", "east-lawn", "community-hall"];

const HERO_PINS: MapPin[] = PLACES.filter((place) => HERO_PLACES.includes(place.id)).map((place) => ({ place, label: place.name }));

const PIPELINE: { title: string; text: string; icon: IconName; tone: string }[] = [
  {
    title: "Notice",
    text: "A bench with no shade, a blocked ramp, a price that is too high, a set of keys gone missing.",
    icon: "eye",
    tone: "clay",
  },
  {
    title: "Structure",
    text: "AI drafts the fields where it is switched on. By hand works just as well, and nothing is ever guessed.",
    icon: "sparkles",
    tone: "cobalt",
  },
  {
    title: "Confirm",
    text: "A person checks every field. Nothing is published, pledged or sent without that step.",
    icon: "shield",
    tone: "forest",
  },
  {
    title: "Act",
    text: "A pledge with real maths, a report with a next step, a seat requested, a circle of two or three.",
    icon: "target",
    tone: "moss",
  },
];

export default function Home() {
  return (
    <>
      {/* Hero: rendered on the server, so it is the first thing anyone sees. */}
      <section className="shell pt-10 md:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
          <div>
            <p className="eyebrow">A neighbourhood action app</p>
            <h1 className="display mt-4">
              Your neighbourhood already has the signals.
              <span className="block italic text-forest">CommonGround turns them into action.</span>
            </h1>
            <p className="lead mt-6 max-w-xl">
              Pool what you buy, share what you notice about the park, find a free seat, get a lost thing home, and meet people to act with.
              No account, no payment, and nothing published without a person confirming it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <AddSignalButton />
              <ButtonLink href="/report" variant="secondary">
                See how it was built
                <Icon name="arrow-right" size={18} />
              </ButtonLink>
            </div>
            <p className="caption mt-4">Everything you add stays on this device.</p>
          </div>
          <ParkMap pins={HERO_PINS} caption="Illustrated map of the neighbourhood with its main areas marked" />
        </div>
      </section>

      <HomeView />

      {/* The pipeline: the one idea the whole app is built around. */}
      <section className="shell mt-16" aria-labelledby="pipeline-title">
        <h2 id="pipeline-title">From a signal to action</h2>
        <p className="lead mt-2 max-w-2xl">Four steps, and the third one is never skipped.</p>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE.map((step, index) => (
            <li key={step.title} className="card flex flex-col gap-3 p-5">
              <span className="flex items-center justify-between gap-3">
                <span className="tile" data-tone={step.tone}>
                  <Icon name={step.icon} size={22} />
                </span>
                <span className="num font-display text-3xl leading-none text-clay" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </span>
              <h3 className="text-xl">{step.title}</h3>
              <p className="text-sm leading-relaxed text-ink-soft">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="shell mt-12 pb-4" aria-label="Try it">
        <div className="grid gap-4 md:grid-cols-2">
          <Link href="/tour" className="card flex flex-col gap-3 p-6 transition-shadow hover:shadow-float" data-tone="clay">
            <span className="eyebrow">New here?</span>
            <span className="font-display text-2xl text-ink">Take the five-step tour</span>
            <span className="text-sm text-ink-soft">
              Publish an access note, report an issue, join a co-buy, join a circle, then see the impact. Each step can be undone.
            </span>
            <span className="mt-2 flex items-center gap-2 text-[15px] font-medium text-[var(--tone)]">
              Start the tour
              <Icon name="arrow-right" size={18} />
            </span>
          </Link>
          <Link href="/profile" className="card flex flex-col gap-3 p-6 transition-shadow hover:shadow-float" data-tone="forest">
            <span className="eyebrow">Your say</span>
            <span className="font-display text-2xl text-ink">Choose what is shown about you</span>
            <span className="text-sm text-ink-soft">
              Your first name, your role, whether your name appears on what you publish, who you have blocked, and a fresh start when you want one.
            </span>
            <span className="mt-2 flex items-center gap-2 text-[15px] font-medium text-[var(--tone)]">
              Open your profile
              <Icon name="arrow-right" size={18} />
            </span>
          </Link>
        </div>
      </section>
    </>
  );
}
