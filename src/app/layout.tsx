import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorkerRegister, SiteChrome } from "@/components/layout";
import { ToastProvider } from "@/components/ui";
import { displayFont } from "@/lib/fonts";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: {
    default: "CommonGround · Turn nearby signals into collective action",
    template: "%s · CommonGround",
  },
  description:
    "A neighbourhood action app for one neighbourhood in Pune: buy together, care for public places, find a free space, find lost things, and meet to act. Guest mode: no login and no payments.",
  applicationName: "CommonGround",
  appleWebApp: { capable: true, title: "CommonGround", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf5ea",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={displayFont.variable}>
      <body className="font-sans antialiased">
        <StoreProvider>
          <ToastProvider>
            <SiteChrome>{children}</SiteChrome>
          </ToastProvider>
        </StoreProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
