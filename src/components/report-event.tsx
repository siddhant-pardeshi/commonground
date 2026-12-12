"use client";
/* eslint-disable @next/next/no-img-element -- the event pictures are already sized copies in /public; the default image loader would need sharp, which the app does not ship */
/**
 * The day the app was built: Touch Grass Builders, Edition 2, on the grass at
 * Kamala Nehru Park. One opener, the day in four beats, the photographs and
 * the clips.
 *
 * As everywhere in the report, motion is an enhancement. Every picture is in
 * the HTML the page is served with, the films load only once they are on
 * screen, and the page's one Pause control stops all of it.
 */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import {
  EVENT,
  EVENT_CLIPS,
  EVENT_GALLERY,
  EVENT_OPENER,
  EVENT_TOTALS,
  clipUrl,
  originalUrl,
  photoUrl,
  posterUrl,
  previewUrl,
  thumbUrl,
  type EventPhoto,
} from "@/lib/event";
import { REPO } from "@/lib/buildInfo";
import { Icon } from "./icons";
import { IconButton } from "./ui";

const pad = (n: number) => String(n).padStart(2, "0");
const PHOTOS = `${REPO.url}/tree/main/docs/event/photos`;
const CLIPS = `${REPO.url}/tree/main/docs/event/video`;

/* ------------------------------------------------------------------ */
/* Small parts                                                         */
/* ------------------------------------------------------------------ */

/** The opener: the biggest group of the day, under a slow drift of light. */
function Opener() {
  const photo = EVENT_OPENER;
  return (
    <figure className="rp-stage -mx-5 mt-10 rounded-none border-x-0 md:mx-0 lg:aspect-[16/9]" data-rv data-screen>
      <div className="relative aspect-[16/9] overflow-hidden lg:absolute lg:inset-0 lg:aspect-auto">
        <img src={photoUrl(photo.slug)} alt={photo.text} width={photo.width} height={photo.height} fetchPriority="high" decoding="async" className="rp-ken loop" />
        <div className="rp-leak loop" aria-hidden="true" />
        <div className="rp-grain loop" aria-hidden="true" />
        <div className="rp-scrim" aria-hidden="true" />
      </div>
      <figcaption className="relative px-5 pb-6 pt-5 lg:absolute lg:inset-x-0 lg:bottom-0 lg:px-10 lg:pb-8 lg:pt-0">
        <p className="eyebrow">{EVENT.name}</p>
        <h3 className="rp-title mt-3 text-[clamp(2.75rem,6vw,6.5rem)]">Built on the grass.</h3>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-cream/85 md:text-lg">
          {EVENT.date}. {EVENT.place}, {EVENT.hours}. The afternoon CommonGround was built for.
        </p>
        <p className="mt-4 flex flex-wrap gap-2" aria-label="The day in numbers">
          <span className="rp-chip">3 hours</span>
          <span className="rp-chip">{EVENT_TOTALS.photos} photographs</span>
          <span className="rp-chip">{EVENT_TOTALS.clips} clips</span>
        </p>
      </figcaption>
    </figure>
  );
}

/** The published times of the day. The line draws itself when the beats arrive. */
function Timeline() {
  return (
    <ol className="rp-timeline mt-12 grid gap-7 md:grid-cols-4 md:gap-8" aria-label="The day in four beats" data-rv>
      {EVENT.beats.map((beat, i) => (
        <li key={beat.title} className="rp-beat grid grid-cols-[3.5rem_minmax(0,1fr)] md:block md:pt-14" style={{ "--i": i } as CSSProperties}>
          <span className="rp-beat-dot ml-2 mt-1.5 md:absolute md:left-0 md:top-2 md:ml-0 md:mt-0" style={{ "--i": `${i * 0.7}s` } as CSSProperties} aria-hidden="true" />
          <div>
            <p className="eyebrow">{beat.when}</p>
            <h4 className="mt-1 text-2xl md:text-3xl">{beat.title}</h4>
            <p className="mt-2 leading-relaxed text-cream/70">{beat.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Subhead({ n, title, note }: { n: string; title: string; note: string }) {
  return (
    <div className="mt-16 flex flex-wrap items-end justify-between gap-3 border-t border-night-line pt-6" data-rv>
      <h3 className="text-3xl md:text-4xl">
        <span className="num mr-3 text-gold">{n}</span>
        {title}
      </h3>
      <p className="max-w-md text-sm leading-relaxed text-cream/60">{note}</p>
    </div>
  );
}

/** A picture that is loading is covered by its small, blurred stand-in until it arrives. */
function markLoaded(image: HTMLImageElement) {
  if (image.complete) image.setAttribute("data-loaded", "");
}

/**
 * The frame leans a few degrees toward the pointer, and the picture slides a
 * little the other way. Written straight to the element: nothing re-renders.
 */
function useLean() {
  const node = useRef<HTMLSpanElement>(null);
  const move = (event: PointerEvent<HTMLElement>) => {
    const el = node.current;
    if (!el || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 8).toFixed(2)}deg`);
    el.style.setProperty("--px", `${(-x * 3).toFixed(2)}%`);
    el.style.setProperty("--py", `${(-y * 3).toFixed(2)}%`);
  };
  const rest = () => {
    const el = node.current;
    if (!el) return;
    for (const name of ["--rx", "--ry", "--px", "--py"]) el.style.removeProperty(name);
  };
  return { node, move, rest };
}

interface PhotoFrameProps {
  photo: EventPhoto;
  /** Where it comes in the gallery, from zero. */
  order: number;
  onOpen: (order: number) => void;
}

function PhotoFrame({ photo, order, onOpen }: PhotoFrameProps) {
  const { node, move, rest } = useLean();
  return (
    <li className="mb-3 break-inside-avoid md:mb-4">
      <button
        type="button"
        className="rp-frame"
        data-rv
        style={{ "--i": order % 3 } as CSSProperties}
        onClick={() => onOpen(order)}
        onPointerMove={move}
        onPointerLeave={rest}
        onPointerCancel={rest}
        aria-label={`Open photograph ${order + 1} of ${EVENT_GALLERY.length}: ${photo.title}`}
      >
        <span className="rp-tilt" ref={node} style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
          <img className="rp-blur" src={thumbUrl(photo.slug)} alt="" aria-hidden="true" decoding="async" />
          <img
            className="rp-sharp"
            src={photoUrl(photo.slug)}
            alt={photo.text}
            width={photo.width}
            height={photo.height}
            loading="lazy"
            decoding="async"
            onLoad={(event) => event.currentTarget.setAttribute("data-loaded", "")}
          />
        </span>
        <span className="rp-tag" aria-hidden="true">
          {pad(order + 1)}
        </span>
      </button>
    </li>
  );
}

interface ScreenProps {
  children: ReactNode;
  /** The running time, shown in the corner. */
  tag: string;
}

/** The screen of a screening: the picture, the play mark and the running time. */
function Screen({ children, tag }: ScreenProps) {
  return (
    <>
      <span className="rp-tilt" style={{ aspectRatio: "16 / 9" }}>
        {children}
      </span>
      <span className="rp-play" aria-hidden="true">
        <Icon name="play" size={22} />
      </span>
      <span className="rp-tag" aria-hidden="true">
        {tag}
      </span>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The light box                                                       */
/* ------------------------------------------------------------------ */

type View = { kind: "photo" | "clip"; index: number } | null;

interface LightboxProps {
  view: View;
  onClose: () => void;
  onStep: (step: 1 | -1) => void;
}

function Lightbox({ view, onClose, onStep }: LightboxProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const photo = view?.kind === "photo" ? EVENT_GALLERY[view.index] : undefined;
  const clip = view?.kind === "clip" ? EVENT_CLIPS[view.index] : undefined;
  const total = photo ? EVENT_GALLERY.length : EVENT_CLIPS.length;

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (view && !node.open) node.showModal();
    if (!view && node.open) node.close();
  }, [view]);

  const onKey = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    onStep(event.key === "ArrowRight" ? 1 : -1);
  };

  return (
    <dialog ref={dialog} className="dialog rp-dialog outline-none" onKeyDown={onKey} onClose={onClose} aria-label={photo ? photo.title : clip ? clip.title : "Picture"}>
      <div className="dialog-card overflow-hidden">
        <div className="dialog-head items-center justify-between gap-3 border-b border-night-line">
          <p className="eyebrow">
            {photo ? "Photograph" : "Clip"}
            {view ? <span className="num">&nbsp; {pad(view.index + 1)} / {pad(total)}</span> : null}
          </p>
          <div className="flex">
            <IconButton icon="arrow-left" label="Previous" onClick={() => onStep(-1)} />
            <IconButton icon="arrow-right" label="Next" onClick={() => onStep(1)} />
            <IconButton icon="close" label="Close" onClick={onClose} />
          </div>
        </div>
        {photo ? (
          <div className="dialog-body">
            <img
              key={photo.slug}
              className="rp-photo mx-auto block max-h-[62dvh] w-auto max-w-full rounded-tile"
              src={photoUrl(photo.slug)}
              alt={photo.text}
              width={photo.width}
              height={photo.height}
              decoding="async"
            />
            <h3 className="mt-5 font-display text-3xl md:text-4xl">{photo.title}</h3>
            <p className="mt-2 leading-relaxed text-cream/80">{photo.text}</p>
            <p className="mt-4">
              <a href={originalUrl(photo.slug)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                <Icon name="external" size={16} />
                The original, full size, on GitHub
              </a>
            </p>
          </div>
        ) : null}
        {clip ? (
          <div className="dialog-body">
            <video key={clip.slug} className="rp-photo mx-auto block max-h-[62dvh] w-full rounded-tile bg-black" src={previewUrl(clip.slug)} poster={posterUrl(clip.slug)} controls autoPlay playsInline />
            <h3 className="mt-5 font-display text-3xl md:text-4xl">{clip.title}</h3>
            <p className="mt-2 leading-relaxed text-cream/80">{clip.text}</p>
            <p className="mt-2 text-sm text-cream/60">This is a short preview. {clip.cut ?? `The full clip runs ${clip.length}.`}</p>
            <p className="mt-4">
              <a href={clipUrl(clip.slug)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                <Icon name="external" size={16} />
                Watch the whole clip on GitHub
              </a>
            </p>
          </div>
        ) : null}
      </div>
    </dialog>
  );
}

/* ------------------------------------------------------------------ */
/* The section                                                         */
/* ------------------------------------------------------------------ */

export function EventSection() {
  const root = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(null);

  // A picture that arrived before the page could listen for it is still shown.
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    node.querySelectorAll<HTMLImageElement>("img.rp-sharp").forEach(markLoaded);
  }, []);

  const step = (direction: 1 | -1) => {
    setView((current) => {
      if (!current) return current;
      const total = current.kind === "photo" ? EVENT_GALLERY.length : EVENT_CLIPS.length;
      return { kind: current.kind, index: (current.index + direction + total) % total };
    });
  };

  return (
    <div ref={root}>
      <Opener />
      <Timeline />

      <div className="mt-14 grid gap-8 lg:grid-cols-2 lg:gap-16">
        <p className="text-lg leading-relaxed text-cream/80 md:text-xl" data-rv>
          Touch Grass Builders is an afternoon for building something outdoors, on the grass, and showing it to the people around you before the
          light goes. Edition 2 met at {EVENT.place}. This app is what Edition 2 was for.
        </p>
        <div className="space-y-4 leading-relaxed text-cream/70" data-rv style={{ "--i": 1 } as CSSProperties}>
          <p>
            CommonGround was written for that one afternoon: eight modules, one spine, and the rule that nothing is published without a person
            confirming it. The day was also held to introduce DeployInn, the platform the app is deployed on.
          </p>
          <p>
            The pictures below are the day as it went, from the first bench to the last picture on the path. People are shown as they were met, and
            not named. No moment appears twice.
          </p>
        </div>
      </div>

      <Subhead
        n="01"
        title="The photographs"
        note="Select any picture to see it large. The arrow keys move between them, and each one links to the untouched original."
      />
      <ul className="mt-8 columns-2 gap-3 md:columns-3 md:gap-4 lg:columns-4">
        {EVENT_GALLERY.map((photo, i) => (
          <PhotoFrame key={photo.slug} photo={photo} order={i} onOpen={(order) => setView({ kind: "photo", index: order })} />
        ))}
      </ul>

      <Subhead
        n="02"
        title="The clips"
        note="Six play here, silently, while they are on screen. The others open on GitHub, where every clip is kept whole."
      />
      <ul className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-10">
        {EVENT_CLIPS.map((clip, i) => {
          // The one tall clip keeps its whole frame, with dark bars either side.
          const shape = clip.slug === "walking-in" ? " rp-tall" : "";
          const screen =
            clip.inline ? (
              <video src={previewUrl(clip.slug)} data-loop muted loop playsInline preload="none" poster={posterUrl(clip.slug)} aria-hidden="true" tabIndex={-1} />
            ) : (
              <img src={posterUrl(clip.slug)} alt="" width={960} height={540} loading="lazy" decoding="async" />
            );
          return (
            <li key={clip.slug} className="min-w-0" data-rv style={{ "--i": i % 3 } as CSSProperties}>
              {clip.inline ? (
                <button
                  type="button"
                  className={`rp-frame rp-screen${shape}`}
                  onClick={() => setView({ kind: "clip", index: i })}
                  aria-label={`Play: ${clip.title} (${clip.length})`}
                >
                  <Screen tag={clip.length}>{screen}</Screen>
                </button>
              ) : (
                <a
                  href={clipUrl(clip.slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`rp-frame rp-screen${shape}`}
                  aria-label={`Watch on GitHub: ${clip.title} (${clip.length})`}
                >
                  <Screen tag={clip.length}>{screen}</Screen>
                </a>
              )}
              <p className="eyebrow mt-4">
                Clip {pad(i + 1)} · {clip.inline ? "Plays here" : "On GitHub"}
                {clip.cut ? " · a cut" : ""}
              </p>
              <h4 className="mt-1 text-2xl">{clip.title}</h4>
              <p className="mt-1 leading-relaxed text-cream/75">{clip.text}</p>
            </li>
          );
        })}
      </ul>

      <p className="mt-12 max-w-2xl text-sm leading-relaxed text-cream/60" data-rv>
        {EVENT_TOTALS.photos} photographs chosen from {EVENT_TOTALS.sourcePhotos} taken on the day, and {EVENT_TOTALS.clips} clips from{" "}
        {EVENT_TOTALS.sourceClips}. The originals, at full resolution, are in the repository:{" "}
        <a href={PHOTOS} target="_blank" rel="noopener noreferrer" className="text-gold underline underline-offset-4">
          the photographs
        </a>{" "}
        and{" "}
        <a href={CLIPS} target="_blank" rel="noopener noreferrer" className="text-gold underline underline-offset-4">
          the clips
        </a>
        .
      </p>

      <Lightbox view={view} onClose={() => setView(null)} onStep={step} />
    </div>
  );
}
