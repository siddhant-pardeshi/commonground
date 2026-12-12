import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

/**
 * Static page furniture. No hooks, so these render on the server and give
 * every page a meaningful first paint before the device store loads.
 */

interface PageHeadProps {
  eyebrow: string;
  title: string;
  blurb: string;
  /** Actions sit under the title. They may be client components. */
  children?: ReactNode;
  aside?: ReactNode;
}

export function PageHead({ eyebrow, title, blurb, children, aside }: PageHeadProps) {
  return (
    <header className="shell pt-8 md:pt-12">
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="max-w-2xl">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-3">{title}</h1>
          <p className="lead mt-4">{blurb}</p>
          {children ? <div className="mt-6 flex flex-wrap gap-3">{children}</div> : null}
        </div>
        {aside}
      </div>
    </header>
  );
}

interface SectionProps {
  title: string;
  blurb?: string;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
}

export function Section({ title, blurb, action, children, id }: SectionProps) {
  return (
    <section className="shell mt-10 md:mt-14" aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-xl">
          <h2 id={id ? `${id}-title` : undefined}>{title}</h2>
          {blurb ? <p className="mt-1.5 text-[15px] text-ink-soft">{blurb}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

interface NoticeProps {
  icon?: IconName;
  className?: string;
  children: ReactNode;
}

/** A short, always-visible caveat. Nothing important is folded away. */
export function Notice({ icon = "info", className, children }: NoticeProps) {
  return (
    <p className={className ? `notice ${className}` : "notice"}>
      <Icon name={icon} size={18} />
      <span>{children}</span>
    </p>
  );
}

/** Three numbered steps, used for the "how this works" explanations. */
export function Steps({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {steps.map((step, index) => (
        <li key={step.title} className="card p-5">
          <span className="num font-display text-3xl leading-none text-clay" aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="sr-only">Step {index + 1}: </span>
          <h3 className="mt-3 text-xl">{step.title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** A short note for pages with seeded content, so the reader always knows what is real. */
export function SampleNotice({ children }: { children?: ReactNode }) {
  return (
    <Notice icon="sparkles">
      {children ?? "Anything marked Sample is example content, not a verified claim about a real place, supplier or person."}
    </Notice>
  );
}
