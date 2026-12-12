"use client";
/**
 * Interactive primitives. Native elements first: real buttons, real radios
 * and the native `<dialog>`, styled rather than re-implemented.
 */
import Link from "next/link";
import qrcode from "qrcode-generator";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { compressPhoto, checkPhoto } from "@/lib/media";
import { initials } from "@/lib/format";
import type { Option, Status } from "@/lib/types";
import { Icon, type IconName } from "./icons";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ */
/* Buttons and links                                                   */
/* ------------------------------------------------------------------ */

type Variant = "primary" | "accent" | "secondary" | "quiet" | "tone";
type Size = "md" | "sm";

const variantClass: Record<Variant, string> = {
  primary: "btn-primary",
  accent: "btn-accent",
  secondary: "btn-secondary",
  quiet: "btn-quiet",
  tone: "btn-tone",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = "primary", size = "md", className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={cx("btn", variantClass[variant], size === "sm" && "btn-sm", className)} {...rest} />;
}

interface ButtonLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  variant?: Variant;
  size?: Size;
}

export function ButtonLink({ href, variant = "primary", size = "md", className, ...rest }: ButtonLinkProps) {
  return <Link href={href} className={cx("btn", variantClass[variant], size === "sm" && "btn-sm", className)} {...rest} />;
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Visible only to assistive technology. Always set one. */
  label: string;
}

export function IconButton({ icon, label, className, type = "button", ...rest }: IconButtonProps) {
  return (
    <button type={type} className={cx("icon-btn", className)} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Chips, tags and stamps                                              */
/* ------------------------------------------------------------------ */

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  pressed?: boolean;
}

/** A filter chip: a toggle button with a pressed state. */
export function Chip({ icon, pressed, className, type = "button", children, ...rest }: ChipProps) {
  return (
    <button type={type} className={cx("chip", className)} aria-pressed={pressed} {...rest}>
      {icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </button>
  );
}

export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("tag", className)}>{children}</span>;
}

export type StampLook = "sample" | "ok" | "warn" | "danger" | "tone" | "plain";

/** Which look a status gets. Seeded content is always visibly "sample". */
export function statusLook(status: Status): StampLook {
  if (status === "sample") return "sample";
  if (status === "resolved" || status === "active") return "ok";
  if (status === "needs_review") return "warn";
  if (status === "community_submitted") return "tone";
  return "plain";
}

export function Stamp({ children, look = "plain", className }: { children: ReactNode; look?: StampLook; className?: string }) {
  return (
    <span className={cx("stamp", className)} data-look={look}>
      {children}
    </span>
  );
}

/** The label every seeded item carries. */
export function SampleTag({ className }: { className?: string }) {
  return (
    <Stamp look="sample" className={className}>
      Sample
    </Stamp>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return <span className={cx("avatar", className)} aria-hidden="true">{initials(name)}</span>;
}

/* ------------------------------------------------------------------ */
/* Forms                                                               */
/* ------------------------------------------------------------------ */

interface NoteProps {
  label: string;
  hint?: string;
  error?: string;
}

function Note({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  if (!hint && !error) return null;
  return (
    <p id={id} className={error ? "error" : "hint"} role={error ? "alert" : undefined}>
      {error ?? hint}
    </p>
  );
}

type TextInputProps = InputHTMLAttributes<HTMLInputElement> & NoteProps;

export function TextInput({ label, hint, error, id, className, ...input }: TextInputProps) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className="field">
      <label className="label" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className={cx("input", className)}
        aria-describedby={hint || error ? `${inputId}-note` : undefined}
        aria-invalid={error ? true : undefined}
        {...input}
      />
      <Note id={`${inputId}-note`} hint={hint} error={error} />
    </div>
  );
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & NoteProps;

export function TextArea({ label, hint, error, id, className, ...input }: TextAreaProps) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className="field">
      <label className="label" htmlFor={inputId}>
        {label}
      </label>
      <textarea
        id={inputId}
        className={cx("textarea", className)}
        aria-describedby={hint || error ? `${inputId}-note` : undefined}
        aria-invalid={error ? true : undefined}
        {...input}
      />
      <Note id={`${inputId}-note`} hint={hint} error={error} />
    </div>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & NoteProps & { options: readonly Option[] };

export function Select({ label, hint, error, id, className, options, ...input }: SelectProps) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className="field">
      <label className="label" htmlFor={inputId}>
        {label}
      </label>
      <select
        id={inputId}
        className={cx("select", className)}
        aria-describedby={hint || error ? `${inputId}-note` : undefined}
        aria-invalid={error ? true : undefined}
        {...input}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <Note id={`${inputId}-note`} hint={hint} error={error} />
    </div>
  );
}

interface ChoiceGroupProps<T extends string> {
  legend: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (next: T) => void;
  hint?: string;
  error?: string;
}

/** One choice from a short list, as pills on real radio inputs. */
export function ChoiceGroup<T extends string>({ legend, options, value, onChange, hint, error }: ChoiceGroupProps<T>) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend className="label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.id} className="opt">
            <input type="radio" name={name} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="hint">{hint}</p>
      ) : null}
    </fieldset>
  );
}

/** Any number of choices, as pills on real checkboxes. */
export function MultiChoice<T extends string>({
  legend,
  options,
  value,
  onChange,
  hint,
}: {
  legend: string;
  options: readonly Option<T>[];
  value: T[];
  onChange: (next: T[]) => void;
  hint?: string;
}) {
  return (
    <fieldset className="field">
      <legend className="label">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const checked = value.includes(option.id);
          return (
            <label key={option.id} className="opt">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onChange(checked ? value.filter((v) => v !== option.id) : [...value, option.id])}
              />
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
      {hint ? <p className="hint">{hint}</p> : null}
    </fieldset>
  );
}

/** An accessible disclosure for the longer explanations. */
export function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group rounded-tile border border-line bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-3 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
        <Icon name="chevron-down" size={18} className="transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
        {summary}
      </summary>
      <div className="space-y-2 px-4 pb-4 text-sm leading-relaxed text-ink-soft">{children}</div>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Dialog                                                              */
/* ------------------------------------------------------------------ */

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/** A modal sheet on phones and a centred card on larger screens. */
export function Dialog({ open, onClose, title, description, children, footer, wide }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      data-wide={wide || undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onClick={(event) => {
        // A click that lands on the dialog element itself is a click on the backdrop.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="dialog-card">
        <div className="dialog-head">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[1.375rem]">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-sm text-ink-soft">
                {description}
              </p>
            ) : null}
          </div>
          <IconButton icon="close" label="Close" onClick={() => ref.current?.close()} />
        </div>
        <div className="dialog-body">{children}</div>
        {footer ? <div className="dialog-foot">{footer}</div> : null}
      </div>
    </dialog>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** For anything that cannot be undone. Cancel is the safe way out. */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = "Keep as it is", danger, onConfirm, onClose }: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} autoFocus>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? "accent" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-[15px] leading-relaxed text-ink-soft">{children}</div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

type ToastFn = (message: string) => void;
const ToastContext = createContext<ToastFn>(() => undefined);

/** A single status line, announced politely. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ key: number; message: string } | null>(null);
  const timer = useRef<number | null>(null);

  const show = useCallback<ToastFn>((message) => {
    setToast({ key: Date.now(), message });
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-8" role="status" aria-live="polite">
        {toast ? (
          <p key={toast.key} className="pop flex max-w-md items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-paper shadow-float">
            <Icon name="check" size={18} />
            {toast.message}
          </p>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastFn {
  return useContext(ToastContext);
}

/** Copies text, with a fallback for browsers without the clipboard API. */
export function useCopy(): (text: string, done?: string) => void {
  const toast = useToast();
  return useCallback(
    async (text: string, done = "Copied to the clipboard") => {
      try {
        await navigator.clipboard.writeText(text);
        toast(done);
      } catch {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.className = "sr-dot";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(area);
        toast(ok ? done : "Could not copy. Select the text and copy it by hand.");
      }
    },
    [toast],
  );
}

/* ------------------------------------------------------------------ */
/* Progress and loading                                                */
/* ------------------------------------------------------------------ */

export function Progress({ value, label }: { value: number; label: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label}>
      <i style={{ "--value": `${percent}%` } as CSSProperties} />
    </div>
  );
}

/** A ring gauge. `value` is 0–1. */
export function Ring({ value, children, size = "3.5rem" }: { value: number; children: ReactNode; size?: string }) {
  return (
    <div className="ring" style={{ "--p": Math.round(Math.min(1, Math.max(0, value)) * 100), "--size": size } as CSSProperties} aria-hidden="true">
      <span>{children}</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span className={cx("skeleton", className)} aria-hidden="true" />;
}

/** Shown in place of a view for the moment the device store is being read. */
export function ViewSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading what is saved on this device">
      <Skeleton className="h-36 w-full" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty card">
      <span className="tile" data-tone="sky">
        <Icon name={icon} size={22} />
      </span>
      <p className="font-display text-xl text-ink">{title}</p>
      {children ? <p className="max-w-sm text-sm">{children}</p> : null}
      {action}
    </div>
  );
}

/** The current time, refreshed every `intervalMs`. Null until mounted, so the clock is never read while rendering. */
export function useNow(intervalMs = 60_000): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Counts up to `value` once visible. Under reduced motion it simply shows the value. */
export function CountUp({ value, format = (n: number) => String(n) }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  const [skip, setSkip] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setShown(reduce ? value : 0);
    setSkip(reduce);
    if (reduce) return;
    let frame = 0;
    const start = performance.now();
    const duration = 800;
    const step = (time: number) => {
      const t = Math.min(1, (time - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(value * eased);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <span ref={ref} className="num" aria-label={format(value)}>
      <span aria-hidden="true">{skip ? format(value) : format(Math.round(shown))}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* QR code and photos                                                  */
/* ------------------------------------------------------------------ */

/** Draws a QR code as one SVG path, so it scales and needs no canvas. */
export function QrCode({ value, size = 176, label }: { value: string; size?: number; label: string }) {
  const path = useMemo(() => {
    let modules: boolean[][] = [];
    try {
      const qr = qrcode(0, "M");
      qr.addData(value);
      qr.make();
      const count = qr.getModuleCount();
      modules = Array.from({ length: count }, (_, row) => Array.from({ length: count }, (_, col) => qr.isDark(row, col)));
    } catch {
      modules = [];
    }
    const offset = 1; // quiet zone
    let d = "";
    modules.forEach((row, r) =>
      row.forEach((dark, c) => {
        if (dark) d += `M${c + offset} ${r + offset}h1v1h-1z`;
      }),
    );
    return { d, size: modules.length + offset * 2 };
  }, [value]);

  if (!path.d) return null;
  return (
    <svg viewBox={`0 0 ${path.size} ${path.size}`} width={size} height={size} role="img" aria-label={label} className="rounded-tile bg-white" shapeRendering="crispEdges">
      <path d={path.d} fill="#1e2a23" />
    </svg>
  );
}

let cachedOrigin: string | null = null;
function readOrigin(): string {
  if (cachedOrigin === null) cachedOrigin = typeof window === "undefined" ? "" : window.location.origin;
  return cachedOrigin;
}
const emptyOrigin = (): string => "";
const neverNotify = (): (() => void) => () => {};

/** The current origin, known only once the page is running in the browser. */
export function useOrigin(): string {
  return useSyncExternalStore(neverNotify, readOrigin, emptyOrigin);
}

interface PhotoPickerProps {
  /** A data URL, once a photo has been chosen. */
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  label?: string;
  hint?: string;
}

export function PhotoPicker({ value, onChange, label = "Add a photo", hint = "JPG, PNG or WebP. It stays on this device." }: PhotoPickerProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    try {
      checkPhoto(file);
      setBusy(true);
      onChange(await compressPhoto(file));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That photo could not be used.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="field">
      {value ? (
        <div className="flex items-center gap-3">
          {/* A local data-URL preview: there is nothing for an image service to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="h-20 w-20 rounded-tile border border-line object-cover" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-medium">Photo added</p>
            <p className="hint">Only people using this device can see it.</p>
            <button type="button" className="btn btn-quiet btn-sm -ml-3" onClick={() => onChange(undefined)}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <label htmlFor={inputId} className="btn btn-secondary w-full">
          <Icon name="camera" />
          {busy ? "Preparing photo…" : label}
        </label>
      )}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-dot"
        onChange={(event) => void handleFiles(event.target.files)}
      />
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : (
        <p className="hint">{hint}</p>
      )}
    </div>
  );
}
