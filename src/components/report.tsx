"use client";
/**
 * The build report: what this app is, what in it is real, what was checked,
 * and where the code lives. It reads from top to bottom in one pass.
 *
 * Motion here is an enhancement. The page is complete in the HTML it is
 * served with: sections only rise in once JavaScript arms them, every loop
 * stops at one Pause control, and a reduced-motion setting gets the still
 * version.
 */
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { IconName } from "./icons";
import { GitHubMark, Icon } from "./icons";
import { ModuleScene, Pipeline } from "./report-scenes";
import { EventSection } from "./report-event";
import { BUILT_FOR, CHECKED_ON, CHECKS, COUNTS, MODULES, NEVER, REAL, REPO, SIMULATED, SPINE, STATS, type Stat } from "@/lib/buildInfo";
import { EVENT } from "@/lib/event";
import { IconButton, useCopy } from "./ui";

const CHAPTERS = [
  { id: "day", label: "The day it was built" },
  { id: "modules", label: "The eight modules" },
  { id: "real", label: "What is real" },
  { id: "checks", label: "The checks" },
  { id: "repo", label: "Get the repo" },
] as const;

/** From an empty folder to a running app. None of these needs a key. */
const START = [
  { label: "Clone the repository", run: "git clone https://github.com/siddhant-pardeshi/commonground.git" },
  { label: "Install", run: "npm install" },
  { label: "Start the app", run: "npm run dev" },
  { label: "Lint, types, tests and the build", run: "npm run check" },
];

/** Three promises a visitor can hold the app to. */
const PROMISES = ["No login", "No payments", "Nothing published without you", "Your data stays on your device"];

/** What is in the repository, folder by folder. */
const TREE = [
  { path: "src/app/", text: `${COUNTS.pages} routes` },
  { path: "src/components/", text: "the views, one per module" },
  { path: "src/lib/logic/", text: "the rules: pricing, matching, scoring, scheduling" },
  { path: "src/lib/actions.ts", text: "every change you can make" },
  { path: "src/server/ai.ts", text: "the only file that talks to a model" },
  { path: "tests/", text: `${COUNTS.tests} tests` },
];

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const readReduced = () => window.matchMedia(REDUCED_MOTION).matches;
const neverReduced = () => false;

/** True when the system asks for less motion. Read live, so a change while the page is open is honoured. */
function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, readReduced, neverReduced);
}

/* ------------------------------------------------------------------ */
/* Small parts                                                         */
/* ------------------------------------------------------------------ */

/** The headline arrives one word at a time. */
function Words({ text, from, sheen = false }: { text: string; from: number; sheen?: boolean }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          <span className={sheen ? "rp-word rp-word-sheen" : "rp-word"} style={{ "--i": from + i } as CSSProperties}>
            {word}
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </>
  );
}

interface ChapterProps {
  id: (typeof CHAPTERS)[number]["id"];
  n: number;
  title: string;
  blurb: string;
  children: ReactNode;
}

function Chapter({ id, n, title, blurb, children }: ChapterProps) {
  return (
    <section id={id} className="shell scroll-mt-32 pb-20 pt-14 md:pb-28 md:pt-20" aria-labelledby={`${id}-title`}>
      <header className="grid gap-2 md:grid-cols-[auto_minmax(0,1fr)] md:gap-8" data-rv>
        <span aria-hidden="true" className="rp-outline num font-display text-[6rem] leading-[0.8] md:text-[9rem]">
          0{n}
        </span>
        <div className="max-w-2xl self-end">
          <h2 id={`${id}-title`} className="text-4xl md:text-5xl">
            {title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-cream/70">{blurb}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

/** A tick that draws itself when its row appears. */
function Tick() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="28"
      height="28"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="rp-check shrink-0 text-gold"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" strokeWidth="1.5" opacity="0.4" />
      <path d="m7.5 12.5 3 3 6-7" />
    </svg>
  );
}

/** Counts from zero the first time it is on screen, so the count is seen. Still under reduced motion. */
function StatTile({ value, label, note }: Stat) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const node = ref.current;
    if (!node || reduced || !("IntersectionObserver" in window)) return;
    let frame = 0;
    const count = () => {
      const start = performance.now();
      const step = (time: number) => {
        const t = Math.min(1, (time - start) / 1100);
        setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          count();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, reduced]);

  return (
    <div className="bg-night-soft p-5 md:p-6">
      <p className="num text-5xl font-semibold leading-none text-cream md:text-6xl">
        <span ref={ref}>{shown}</span>
      </p>
      <p className="mt-2 font-medium text-gold">{label}</p>
      <p className="mt-1 text-xs text-cream/60">{note}</p>
    </div>
  );
}

const LEDGER_LOOK = {
  gold: { text: "text-gold", dot: "bg-gold" },
  cream: { text: "text-cream", dot: "bg-cream" },
  ember: { text: "text-ember", dot: "bg-ember" },
} as const;

interface LedgerProps {
  title: string;
  icon: IconName;
  tone: keyof typeof LEDGER_LOOK;
  items: { text: string; why?: string }[];
}

/** One column of the honesty ledger. */
function Ledger({ title, icon, tone, items }: LedgerProps) {
  const look = LEDGER_LOOK[tone];
  return (
    <div className="rp-card p-5 md:p-6">
      <h3 className="flex items-center gap-2 text-2xl">
        <Icon name={icon} size={20} className={look.text} />
        {title}
      </h3>
      <ul className="mt-4 space-y-3">
        {items.map((item, i) => (
          <li key={item.text} className="flex gap-3 text-sm leading-relaxed text-cream/80" data-rv style={{ "--i": i } as CSSProperties}>
            <span aria-hidden="true" className={`mt-2 size-1.5 shrink-0 rounded-full ${look.dot}`} />
            <span>
              {item.text}
              {item.why ? <span className="mt-1 block text-cream/55">{item.why}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The page                                                            */
/* ------------------------------------------------------------------ */

export function ReportView() {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const copy = useCopy();
  const animate = !reduced;

  // Sections rise in when they are scrolled to. They are visible until this runs.
  useEffect(() => {
    const node = root.current;
    if (!node || !("IntersectionObserver" in window)) return;
    const targets = Array.from(node.querySelectorAll<HTMLElement>("[data-rv]"));
    targets.forEach((target) => target.classList.add("rv"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -48px 0px" },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, []);

  // The loops answer to data-motion. The SVG loops are paused here, the films
  // are played and paused here, and both run only while they are on screen.
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const scenes = Array.from(node.querySelectorAll<SVGSVGElement>("svg[data-loop]"));
    const films = Array.from(node.querySelectorAll<HTMLVideoElement>("video[data-loop]"));
    const stages = Array.from(node.querySelectorAll<HTMLElement>("[data-screen]"));
    const onScreen = new Set<Element>();
    const sync = () => {
      for (const scene of scenes) {
        if (!animate || paused || !onScreen.has(scene)) scene.pauseAnimations();
        else scene.unpauseAnimations();
      }
      for (const film of films) {
        if (!animate || paused || !onScreen.has(film)) film.pause();
        else if (film.paused) void film.play().catch(() => undefined);
      }
      for (const stage of stages) stage.toggleAttribute("data-idle", !onScreen.has(stage));
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) onScreen.add(entry.target);
          else onScreen.delete(entry.target);
        }
        sync();
      },
      { threshold: 0.05 },
    );
    [...scenes, ...films, ...stages].forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [animate, paused]);

  // A thin bar shows how far down the page the reader is.
  useEffect(() => {
    const bar = progress.current;
    if (!bar) return;
    let frame = 0;
    const paint = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)).toFixed(4) : 0})`;
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    };
    paint();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div ref={root} className="rp" data-motion={reduced ? "off" : paused ? "paused" : "on"}>
      <span ref={progress} className="rp-bar" aria-hidden="true" />

      {/* The sections, and the one control that stops every loop on the page */}
      <nav aria-label="Report sections" className="sticky top-14 z-30 border-b border-night-line bg-night/90 backdrop-blur">
        <div className="shell flex items-center gap-3 py-1.5">
          <ol className="rp-scroll flex min-w-0 flex-1 gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,black_88%,transparent)]">
            {CHAPTERS.map((chapter, i) => (
              <li key={chapter.id}>
                <a
                  href={`#${chapter.id}`}
                  className="rp-chip whitespace-nowrap no-underline transition-colors hover:border-gold hover:text-gold focus-visible:text-gold"
                >
                  <span className="num text-gold">0{i + 1}</span>
                  {chapter.label}
                </a>
              </li>
            ))}
          </ol>
          {animate ? (
            <button
              type="button"
              onClick={() => setPaused((value) => !value)}
              aria-pressed={paused}
              aria-label={paused ? "Play motion" : "Pause motion"}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-night-line bg-night-soft px-3 text-sm font-medium text-cream hover:border-gold"
            >
              <Icon name={paused ? "play" : "pause"} size={16} />
              <span className="hidden sm:inline" aria-hidden="true">
                {paused ? "Play motion" : "Pause motion"}
              </span>
            </button>
          ) : null}
        </div>
      </nav>

      {/* Hero and the spine */}
      <div className="rp-aurora relative overflow-hidden">
        <div className="rp-glow" aria-hidden="true" />
        <header className="shell relative pb-14 pt-12 md:pb-20 md:pt-20">
          <p className="eyebrow">Build report · CommonGround</p>
          <h1 className="rp-title mt-4">
            <Words text="A signal walks in." from={0} />
            <br />
            <Words text="Action walks out." from={4} sheen />
          </h1>
          <div className="mt-8 max-w-2xl">
            <div>
              <p className="text-lg leading-relaxed text-cream/75 md:text-xl">
                CommonGround is a neighbourhood action app. Eight modules share one spine, and one rule runs through all of them: nothing is
                published without a person confirming it.
              </p>
              <p className="mt-4 text-sm text-cream/60">Built for {BUILT_FOR}.</p>
              <a href="#day" className="group mt-3 inline-flex min-h-11 items-center gap-2 rounded-full text-sm font-medium text-gold no-underline hover:text-cream focus-visible:text-cream">
                <span className="size-2 rounded-full bg-gold transition-transform group-hover:scale-150" aria-hidden="true" />
                See the day it was built: {EVENT.place}
                <Icon name="arrow-right" size={16} />
              </a>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={REPO.url} target="_blank" rel="noopener noreferrer" className="btn btn-accent">
                  <GitHubMark size={18} />
                  Open the repository
                  <Icon name="external" size={16} />
                </a>
                <button type="button" className="btn btn-secondary" onClick={() => copy(REPO.clone, "Clone command copied")}>
                  <Icon name="copy" size={16} />
                  Copy the clone command
                </button>
              </div>
            </div>
            <ul className="flex flex-wrap gap-2" aria-label="What to expect">
              {PROMISES.map((item) => (
                <li key={item} className="rp-chip">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </header>

        <div className="shell relative pb-16 md:pb-24">
          <div className="rp-card p-4 md:p-8" data-rv>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-2xl md:text-3xl">Four steps. Every module.</h2>
              <p className="text-sm text-cream/60">One signal, all the way through.</p>
            </div>
            <div className="mt-4 hidden sm:block">
              <Pipeline animate={animate} />
            </div>
            <ol className="mt-6 grid gap-4 sm:hidden">
              {SPINE.map((item, i) => (
                <li key={item.step} className="flex gap-3">
                  <span className="num flex size-9 shrink-0 items-center justify-center rounded-full border border-night-line text-sm font-semibold text-gold">
                    {i + 1}
                  </span>
                  <span>
                    <b className="block font-semibold text-cream">{item.step}</b>
                    <span className="text-sm leading-relaxed text-cream/70">{item.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      {/* 01: the day */}
      <Chapter
        id="day"
        n={1}
        title="The day it was built."
        blurb={`${EVENT.name} met at ${EVENT.place} on ${EVENT.date}. Fourteen photographs and fifteen clips, each one a different moment, from the first bench to the last picture on the path.`}
      >
        <EventSection />
      </Chapter>

      {/* 02: the modules */}
      <Chapter
        id="modules"
        n={2}
        title="Eight modules. One spine."
        blurb="Four modules are the heart of it. Four more came from what a park full of people actually needs. Each card shows the one idea the module is built around."
      >
        <ul className="mt-10 grid gap-5 md:grid-cols-2">
          {MODULES.map((module, i) => (
            <li key={module.id}>
              <article className="rp-card h-full overflow-hidden" data-rv style={{ "--i": i % 2 } as CSSProperties}>
                <div className="border-b border-night-line bg-night px-4 pt-4">
                  <ModuleScene id={module.id} animate={animate} label={`${module.name}: ${module.tagline}`} />
                </div>
                <div className="p-5 md:p-6">
                  <p className="eyebrow">
                    Module {i + 1} of 8
                  </p>
                  <h3 className="mt-2 text-2xl md:text-3xl">{module.name}</h3>
                  <p className="mt-1 font-medium text-gold">{module.tagline}</p>
                  <p className="mt-3 leading-relaxed text-cream/75">{module.text}</p>
                  <Link href={module.href} className="btn btn-quiet btn-sm mt-4 -ml-3">
                    Try it in the app
                    <Icon name="arrow-right" size={16} />
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </Chapter>

      {/* 03: the ledger */}
      <Chapter
        id="real"
        n={3}
        title="What is real. What is sample. What is never done."
        blurb="An app is honest when it says which is which. These three lists are true of the app itself, not only of this page."
      >
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          <Ledger title="Runs for real" icon="check" tone="gold" items={REAL.map((text) => ({ text }))} />
          <Ledger title="Sample, and marked as such" icon="eye" tone="cream" items={SIMULATED} />
          <Ledger title="Never, by design" icon="block" tone="ember" items={NEVER.map((text) => ({ text }))} />
        </div>
      </Chapter>

      {/* 04: the checks */}
      <Chapter
        id="checks"
        n={4}
        title="Checked, not claimed."
        blurb="Four checks, run before this app was published, with the results as they came back. The same four run again on every change to the repository."
      >
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-start">
          <ul className="space-y-3">
            {CHECKS.map((check, i) => (
              <li key={check.name} className="rp-card flex flex-wrap items-center gap-x-5 gap-y-2 p-4 md:p-5" data-rv style={{ "--i": i } as CSSProperties}>
                {check.ok ? (
                  <Tick />
                ) : (
                  <Icon name="close" size={26} className="shrink-0 text-ember" />
                )}
                <p className="min-w-0 flex-1 basis-40 font-semibold">{check.name}</p>
                <p className={`num font-semibold ${check.ok ? "text-gold" : "text-ember"}`}>{check.result}</p>
              </li>
            ))}
          </ul>
          <div className="rp-card grid grid-cols-2 gap-px overflow-hidden bg-night-line" data-rv>
            {STATS.map((stat) => (
              <StatTile key={stat.label} {...stat} />
            ))}
          </div>
        </div>
        <p className="mt-4 text-sm text-cream/60">
          Run on {CHECKED_ON}, and again on every change to the repository.
        </p>
      </Chapter>

      {/* 05: the repository */}
      <Chapter id="repo" n={5} title="Take the code with you." blurb="Clone it and it runs straight away: no keys to find and nothing to sign in to.">
        <div className="rp-card mt-10 overflow-hidden" data-rv>
          <div className="grid grid-cols-1 gap-8 p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:p-10">
            <div className="min-w-0">
              <h3 className="text-4xl md:text-5xl">Clone it. Break it. Make it yours.</h3>
              <ol className="mt-6 space-y-2" aria-label="From an empty folder to a running app">
                {START.map((step, i) => (
                  <li key={step.run} className="flex items-center gap-3 rounded-tile border border-night-line bg-night p-2 pl-4">
                    <span className="num text-sm text-cream/50" aria-hidden="true">
                      {i + 1}
                    </span>
                    <code className="rp-mono min-w-0 flex-1 truncate text-cream">{step.run}</code>
                    <IconButton icon="copy" label={`Copy: ${step.label}`} className="-mr-1" onClick={() => copy(step.run, "Copied")} />
                  </li>
                ))}
              </ol>
              <div className="mt-6 flex flex-wrap gap-3">
                <a href={REPO.url} target="_blank" rel="noopener noreferrer" className="btn btn-accent">
                  <GitHubMark size={18} />
                  Star it on GitHub
                  <Icon name="external" size={16} />
                </a>
                <a href={REPO.issues} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                  <Icon name="message" size={16} />
                  Open an issue
                </a>
              </div>
            </div>
            <div className="min-w-0 border-t border-night-line pt-8 md:border-l md:border-t-0 md:pl-8 md:pt-0">
              <p className="eyebrow">Inside the repository</p>
              <dl className="mt-4 space-y-3 border-l-2 border-gold pl-4">
                {TREE.map((row) => (
                  <div key={row.path}>
                    <dt className="rp-mono text-cream">{row.path}</dt>
                    <dd className="text-sm leading-relaxed text-cream/60">{row.text}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm leading-relaxed text-cream/60">
                The rules are plain functions, so they can be read, and tested, on their own.
              </p>
            </div>
          </div>
        </div>
      </Chapter>

      <footer className="shell border-t border-night-line py-10 text-sm leading-relaxed text-cream/60">
        <p className="max-w-2xl">
          CommonGround was built for {BUILT_FOR}. No login, no payments, nothing published without a person confirming it, and nothing on this
          page that the app does not do.
        </p>
        <Link href="/" className="btn btn-quiet btn-sm mt-4 -ml-3">
          <Icon name="arrow-left" size={16} />
          Back to the app
        </Link>
      </footer>
    </div>
  );
}
