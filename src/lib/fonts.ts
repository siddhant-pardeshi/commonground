import localFont from "next/font/local";

/**
 * Instrument Serif, bundled under the SIL Open Font License (see
 * `app/fonts/OFL.txt`). It carries every heading and big number, so nothing is
 * fetched from a font service at build time or in the browser.
 */
export const displayFont = localFont({
  src: [
    { path: "../app/fonts/InstrumentSerif-Regular.woff2", weight: "400", style: "normal" },
    { path: "../app/fonts/InstrumentSerif-Italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-display-loaded",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});
