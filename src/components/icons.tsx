import type { ReactNode, SVGProps } from "react";

/**
 * One monoline icon set, drawn on a 24-unit grid at a 1.75 stroke.
 * Icons are decorative by default (`aria-hidden`); an icon-only button
 * supplies its own `aria-label`.
 */
const PATHS = {
  home: (
    <>
      <path d="M3.5 11 12 4l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  cart: (
    <>
      <path d="M4 9h16l-1.6 9.2a1.5 1.5 0 0 1-1.5 1.3H7.1a1.5 1.5 0 0 1-1.5-1.3L4 9Z" />
      <path d="M8.5 9 12 3.5 15.5 9" />
      <path d="M9 13v3M15 13v3" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6.5-5.4-6.5-10.3a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21Z" />
      <circle cx="12" cy="10.5" r="2.4" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19.5c0-3 2.5-5.2 5.5-5.2s5.5 2.2 5.5 5.2" />
      <path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8" />
      <path d="M17 14.6c2 .6 3.5 2.4 3.5 4.9" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  "chevron-right": <path d="M9.5 6l6 6-6 6" />,
  "chevron-left": <path d="M14.5 6l-6 6 6 6" />,
  "chevron-down": <path d="M6 9.5l6 6 6-6" />,
  "arrow-right": <path d="M4.5 12h15M13.5 6l6 6-6 6" />,
  "arrow-left": <path d="M19.5 12h-15M10.5 6l-6 6 6 6" />,
  "arrow-up-right": <path d="M7 17 17 7M9 7h8v8" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  leaf: (
    <>
      <path d="M5 19C5 10 10 5 20 4.5c.5 10-4.5 15-13 15" />
      <path d="M5 19c2-5 5.5-8.5 10-11" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="3.6" />
      <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6" />
    </>
  ),
  bench: <path d="M4 10h16M5.5 10V7.5h13V10M6 10v8M18 10v8M4 14h16" />,
  droplet: <path d="M12 3.5s6 6.3 6 10.4a6 6 0 0 1-12 0C6 9.8 12 3.5 12 3.5Z" />,
  route: (
    <>
      <path d="M6.5 19h8a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7h7" />
      <circle cx="4.8" cy="19" r="1.5" />
      <circle cx="18.6" cy="5" r="1.5" />
    </>
  ),
  stroller: (
    <>
      <path d="M6 9.5h9l1.6 5.2h3" />
      <circle cx="12.5" cy="17.2" r="4.2" />
      <path d="M12.5 13V9.5" />
      <circle cx="17.4" cy="5.6" r="1.4" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4.5 21 19.5H3L12 4.5Z" />
      <path d="M12 10v4.2M12 17.2v.3" />
    </>
  ),
  flag: <path d="M6 21V4M6 5h11.5l-2 3.5 2 3.5H6" />,
  bulb: (
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M8.5 14.5a5.5 5.5 0 1 1 7 0c-.9.9-1.5 1.7-1.5 3.5h-4c0-1.8-.6-2.6-1.5-3.5Z" />
    </>
  ),
  share: <path d="M12 15V4M8 7.5 12 3.5l4 4M6 11H5v9.5h14V11h-1" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 5V4H5v11h1" />
    </>
  ),
  download: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />,
  camera: (
    <>
      <path d="M4 8.5h3.2l1.6-2.5h6.4l1.6 2.5H20v10.5H4V8.5Z" />
      <circle cx="12" cy="13.5" r="3.2" />
    </>
  ),
  image: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M4 16.5 9.5 11l4 4 2.5-2.5 4 4" />
      <circle cx="15.5" cy="9" r="1.4" />
    </>
  ),
  mic: (
    <>
      <rect x="9.2" y="3.5" width="5.6" height="10" rx="2.8" />
      <path d="M6 11.5a6 6 0 0 0 12 0M12 17.5v3" />
    </>
  ),
  sparkles: (
    <>
      <path d="M11 4l1.5 4L16.5 9.5 12.5 11 11 15 9.5 11 5.5 9.5 9.5 8 11 4Z" />
      <path d="M18 14l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" />
      <path d="M6 16.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5.5-1.3Z" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  building: (
    <>
      <path d="M5.5 20.5V5A1.5 1.5 0 0 1 7 3.5h10A1.5 1.5 0 0 1 18.5 5v15.5M3.5 20.5h17" />
      <path d="M9 8h1.5M13.5 8H15M9 11.5h1.5M13.5 11.5H15M9 15h1.5M13.5 15H15" />
      <path d="M10.5 20.5v-3h3v3" />
    </>
  ),
  door: (
    <>
      <path d="M5 20.5V6.5l9-2.5v16.5M3.5 20.5H20" />
      <path d="M10.8 13v.6" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15.5" r="4" />
      <path d="M11 12.5 20 3.5M17 6.5l2.5 2.5M14.5 9l2 2" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 8V7.5A2.5 2.5 0 0 1 6.5 5H17v3" />
      <rect x="4" y="8" width="16.5" height="11" rx="2.5" />
      <path d="M15.8 13.5h.4" />
    </>
  ),
  phone: (
    <>
      <rect x="6.5" y="3" width="11" height="18" rx="2.5" />
      <path d="M10.5 17.5h3" />
    </>
  ),
  qr: (
    <>
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" />
      <path d="M14 14h3v3h-3zM20 14v.3M14 20h.3M17 20h3v-3" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 1 0-5.6l3-3a4 4 0 0 1 5.6 5.6l-1.3 1.3" />
      <path d="M14 10a4 4 0 0 1 0 5.6l-3 3a4 4 0 0 1-5.6-5.6l1.3-1.3" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 19.5 6v6c0 4.5-3.2 7.4-7.5 8.5C7.7 19.4 4.5 16.5 4.5 12V6L12 3.5Z" />
      <path d="M9 12l2.2 2.2L15.2 10" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.6v.3" />
    </>
  ),
  refresh: <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4.2h-4.2" />,
  play: <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />,
  pause: <path d="M8.5 5.5v13M15.5 5.5v13" />,
  external: <path d="M14 5h5v5M19 5l-8.5 8.5M19 13.5V18a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 18V6a1.5 1.5 0 0 1 1.5-1.5H10" />,
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="M15.5 15.5 20 20" />
    </>
  ),
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  list: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.3M4.5 12h.3M4.5 17.5h.3" />,
  map: (
    <>
      <path d="M4 6.5 9 4.5l6 2 5-2v13l-5 2-6-2-5 2V6.5Z" />
      <path d="M9 4.5v13M15 6.5v13" />
    </>
  ),
  trash: <path d="M5 7h14M9.5 7V4.5h5V7M6.5 7l.8 13h9.4l.8-13M10.3 10.5v6M13.7 10.5v6" />,
  edit: <path d="M4.5 19.5h3.6L18.6 9a2 2 0 0 0 0-2.8l-.8-.8a2 2 0 0 0-2.8 0L4.5 15.9v3.6ZM14.5 6l3.5 3.5" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.5 8.5l-2.2 5-5 2.2 2.2-5 5-2.2Z" />
    </>
  ),
  logout: <path d="M14.5 8V5.5h-10v13h10V16M10 12h10.5M17.5 8.5 21 12l-3.5 3.5" />,
  block: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M6 6l12 12" />
    </>
  ),
  zap: <path d="M13 3.5 5 13.5h6l-1 7 8-10h-6l1-7Z" />,
  book: <path d="M5 4.5h5.5A2.5 2.5 0 0 1 13 7v12.5A2.5 2.5 0 0 0 10.5 17H5V4.5ZM19 4.5h-5.5A2.5 2.5 0 0 0 11 7v12.5A2.5 2.5 0 0 1 13.5 17H19V4.5Z" />,
  pair: (
    <>
      <circle cx="8.5" cy="9" r="3" />
      <circle cx="15.5" cy="9" r="3" />
      <path d="M3.5 19c0-2.6 2.2-4.5 5-4.5s5 1.9 5 4.5" />
      <path d="M13.6 14.9c.6-.3 1.2-.4 1.9-.4 2.8 0 5 1.9 5 4.5" />
    </>
  ),
  projector: (
    <>
      <rect x="3.5" y="5.5" width="17" height="10" rx="2" />
      <circle cx="12" cy="10.5" r="2.2" />
      <path d="M8 20h8M12 15.5V20" />
    </>
  ),
  wifi: <path d="M4 9.5a12 12 0 0 1 16 0M7 13a8 8 0 0 1 10 0M10 16.3a4 4 0 0 1 4 0M12 19.3v.2" />,
  plug: <path d="M9 3.5V8M15 3.5V8M6.5 8h11v3a5.5 5.5 0 0 1-11 0V8ZM12 16.5v4" />,
  hand: <path d="M7 12.5V6a1.3 1.3 0 0 1 2.6 0v5M9.6 11V4.3a1.3 1.3 0 0 1 2.6 0V11M12.2 11V5.3a1.3 1.3 0 0 1 2.6 0V12M14.8 12.2V8.3a1.3 1.3 0 0 1 2.6 0v5.2c0 3.9-2.4 7-6.2 7-3 0-4.5-1.6-6.7-5.2-.6-1 .5-2 1.4-1.4l1.1.8" />,
  message: <path d="M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3v-10Z" />,
  bell: (
    <>
      <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14l1.5-2Z" />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  eye: (
    <>
      <path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  menu: <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />,
  chart: <path d="M4.5 4.5v15h15M8.5 15.5v-4M12.5 15.5V8M16.5 15.5v-6.5" />,
  layers: <path d="m12 4 8.5 4.5L12 13 3.5 8.5 12 4ZM4.5 12.5 12 16.5l7.5-4M4.5 16.5 12 20.5l7.5-4" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.8" />
      <circle cx="12" cy="12" r="1.4" />
    </>
  ),
  code: <path d="m9 7.5-4.5 4.5L9 16.5M15 7.5l4.5 4.5L15 16.5" />,
  slug: <path d="M3.5 12c3.6-5.2 13.4-5.2 17 0-3.6 5.2-13.4 5.2-17 0Z" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
  /** Edge length in pixels. */
  size?: number;
}

export function Icon({ name, size = 20, className, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}

/** The GitHub mark (octicon "mark-github", MIT), drawn as a filled silhouette. */
export function GitHubMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="currentColor" aria-hidden="true" focusable="false" className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

/** The CommonGround mark: two circles and the ground they share. */
export function LogoMark({ size = 32, className, title }: { size?: number; className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} fill="none" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title ? <title>{title}</title> : null}
      <circle cx="13" cy="14" r="8" fill="var(--color-forest-tint)" stroke="var(--color-forest)" strokeWidth="1.8" />
      <circle cx="21" cy="14" r="8" fill="var(--color-clay-tint)" stroke="var(--color-clay)" strokeWidth="1.8" />
      <path d="M5 26h22" stroke="var(--color-forest)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
