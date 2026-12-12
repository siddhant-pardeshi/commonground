"use client";
/**
 * The app shell: a header on larger screens, bottom navigation on phones,
 * and one entry point for adding a local signal from anywhere.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { NEIGHBORHOOD } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { updateProfile } from "@/lib/actions";
import { initials } from "@/lib/format";
import { Button, Dialog, useToast } from "./ui";
import { GitHubMark, Icon, LogoMark, type IconName } from "./icons";

const PRIMARY = [
  { href: "/buy", label: "Buy", icon: "cart" },
  { href: "/places", label: "Places", icon: "pin" },
  { href: "/spaces", label: "Spaces", icon: "building" },
  { href: "/found", label: "FindIt", icon: "key" },
  { href: "/connect", label: "Connect", icon: "users" },
] as const satisfies readonly { href: string; label: string; icon: IconName }[];

const MOBILE_NAV = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/buy", label: "Buy", icon: "cart" },
  { href: "/places", label: "Places", icon: "pin" },
  { href: "/connect", label: "Connect", icon: "users" },
  { href: "/profile", label: "Profile", icon: "user" },
] as const satisfies readonly { href: string; label: string; icon: IconName }[];

/** Every way a neighbour can add a signal, in one place. */
const SIGNALS = [
  { href: "/signal?type=observation", label: "Add an access or comfort note", blurb: "Shade, seating, steps, surface, water", icon: "bench", tone: "clay" },
  { href: "/signal?type=issue", label: "Report a public-space issue", blurb: "Turn what you saw into a shareable report", icon: "flag", tone: "clay" },
  { href: "/found?new=1", label: "Post something lost or found", blurb: "Or start a lost-phone recovery card", icon: "key", tone: "plum" },
  { href: "/buy", label: "Start or join a co-buy", blurb: "Compare quotes and pledge a quantity", icon: "cart", tone: "moss" },
  { href: "/spaces?book=1", label: "Book a space", blurb: "Find a free room and request seats", icon: "door", tone: "teal" },
  { href: "/connect", label: "Join a local circle or pair up", blurb: "A ten-minute mission, or a trail together", icon: "pair", tone: "cobalt" },
] as const satisfies readonly { href: string; label: string; blurb: string; icon: IconName; tone: string }[];

/* ------------------------------------------------------------------ */
/* "Add a signal" is reachable from the header, the floating button    */
/* and the home dashboard, so its state lives in a context.            */
/* ------------------------------------------------------------------ */

const SignalContext = createContext<() => void>(() => undefined);

/** Opens the sheet that lists every kind of signal. */
export function useAddSignal(): () => void {
  return useContext(SignalContext);
}

/**
 * Wraps the whole page, so the header, the floating button and the views can
 * all open the sheet. The sheet is rendered here, once.
 */
function SignalSheet({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openSheet = useCallback(() => setOpen(true), []);
  return (
    <SignalContext.Provider value={openSheet}>
      {children}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Add a local signal"
        description="What did you notice? A person confirms every field before anything is published."
      >
        <ul className="space-y-2">
          {SIGNALS.map((signal) => (
            <li key={signal.href}>
              <Link
                href={signal.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-tile border border-line bg-surface p-3 transition-colors hover:bg-sunken"
              >
                <span className="tile" data-tone={signal.tone}>
                  <Icon name={signal.icon} size={22} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-ink">{signal.label}</span>
                  <span className="block text-sm text-ink-soft">{signal.blurb}</span>
                </span>
                <Icon name="arrow-right" size={18} className="ml-auto text-ink-faint" />
              </Link>
            </li>
          ))}
        </ul>
      </Dialog>
    </SignalContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function DemoPill() {
  const { state, update } = useStore();
  const toast = useToast();
  if (!state) return <span className="h-9 w-24" />;
  const on = state.profile.demoMode;
  return (
    <button
      type="button"
      className="chip h-9"
      aria-pressed={on}
      title={on ? "Sample content is shown. Tap to hide it." : "Only content from this device is shown. Tap to show sample content."}
      onClick={() => {
        update((s) => updateProfile(s, { demoMode: !s.profile.demoMode }));
        toast(on ? "Sample content hidden" : "Sample content shown");
      }}
    >
      <span className="num h-2 w-2 rounded-full bg-current" aria-hidden="true" />
      Sample content
      <span className="sr-only">{on ? " on" : " off"}</span>
    </button>
  );
}

function NeighborhoodPicker() {
  return (
    <label className="relative">
      <span className="sr-only">Neighborhood</span>
      <select className="select h-9 min-h-0 w-auto rounded-full py-0 pl-10 pr-9 text-sm font-medium" defaultValue={NEIGHBORHOOD.id} aria-describedby="neighborhood-note">
        <option value={NEIGHBORHOOD.id}>{NEIGHBORHOOD.name}</option>
        <option value="other" disabled>
          More neighborhoods soon
        </option>
      </select>
      <Icon name="pin" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-forest" />
    </label>
  );
}

function ProfileLink() {
  const { state } = useStore();
  const name = state?.profile.firstName ?? "Guest";
  return (
    <Link href="/profile" className="flex min-h-11 items-center gap-2 rounded-full pl-1 pr-3 hover:bg-sunken" aria-label={`Profile: ${name}`}>
      <span className="avatar" data-tone="forest">
        {initials(name)}
      </span>
      <span className="hidden text-sm font-medium lg:block">{name}</span>
    </Link>
  );
}

function Header() {
  const pathname = usePathname();
  const addSignal = useAddSignal();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="shell flex h-16 items-center gap-3">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-full pr-2" aria-current={pathname === "/" ? "page" : undefined}>
          <LogoMark size={30} />
          <span className="font-display text-[1.375rem] leading-none tracking-[-0.01em] text-ink">CommonGround</span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Primary">
          {PRIMARY.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
              className="rounded-full px-3.5 py-2 text-[15px] font-medium text-ink-soft transition-colors hover:bg-sunken hover:text-ink aria-[current=page]:bg-forest aria-[current=page]:text-surface"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden md:inline">
            <NeighborhoodPicker />
          </span>
          <DemoPill />
          <Button variant="accent" className="hidden md:inline-flex" onClick={addSignal}>
            <Icon name="plus" size={18} />
            Add a signal
          </Button>
          <ProfileLink />
        </div>
      </div>
      <p id="neighborhood-note" className="sr-only">
        One neighbourhood is available so far.
      </p>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Mobile navigation and floating button                               */
/* ------------------------------------------------------------------ */

function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Primary"
    >
      <ul className="grid grid-cols-5">
        {MOBILE_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium tracking-[0.04em] text-ink-soft aria-[current=page]:text-forest"
              >
                <span className="relative">
                  <Icon name={item.icon} size={22} />
                  {active ? <span className="absolute -bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-forest" aria-hidden="true" /> : null}
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function FloatingAdd() {
  const addSignal = useAddSignal();
  return (
    <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] right-4 z-40 md:hidden">
      <button type="button" className="btn btn-accent shadow-float" onClick={addSignal}>
        <Icon name="plus" size={18} />
        Add a signal
      </button>
    </div>
  );
}

/** The build report is a full-bleed dark page, so it gets its own minimal bar. */
function ReportBar() {
  return (
    <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between bg-night/90 px-4 backdrop-blur">
      <Link href="/" className="flex min-h-11 items-center gap-2 rounded-full text-sm font-medium text-cream hover:text-white">
        <Icon name="arrow-left" size={18} />
        Back to the app
      </Link>
      <a
        href="https://github.com/siddhant-pardeshi/commonground"
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-11 items-center gap-2 rounded-full border border-night-line px-4 text-sm font-medium text-cream hover:bg-night-soft"
      >
        <GitHubMark size={18} />
        <span>
          <span className="sr-only">CommonGround on GitHub (opens in a new tab): </span>
          <span className="hidden sm:inline" aria-hidden="true">
            Star on GitHub
          </span>
          <span className="sr-only">Star on GitHub</span>
        </span>
      </a>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isReport = pathname.startsWith("/report");

  if (isReport) {
    return (
      <>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <ReportBar />
        <main id="main" className="min-h-dvh pt-14">
          {children}
        </main>
      </>
    );
  }

  return (
    <SignalSheet>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className="pb-28 md:pb-16">
        {children}
      </main>
      <FloatingAdd />
      <BottomNav />
    </SignalSheet>
  );
}

/** Registers the service worker in production only, so local development never serves stale files. */
export function ServiceWorkerRegister() {
  const router = useRouter();
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        // When a new version takes over, reload once so pages and scripts match.
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "activated" && navigator.serviceWorker.controller) router.refresh();
          });
        });
      } catch {
        // Offline support is a bonus. Never let it get in the way of the app.
      }
    };
    void register();
  }, [router]);
  return null;
}
