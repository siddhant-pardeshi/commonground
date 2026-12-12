import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { PageHead, Section } from "@/components/page";
import { ButtonLink } from "@/components/ui";

const PLACES_TO_GO: { href: string; label: string; text: string; icon: IconName }[] = [
  { href: "/", label: "Home", text: "The dashboard and today's numbers.", icon: "home" },
  { href: "/buy", label: "Buy together", text: "Co-buys, quotes and pledges.", icon: "cart" },
  { href: "/places", label: "Places", text: "Access notes and issue reports.", icon: "pin" },
  { href: "/spaces", label: "Find a space", text: "Availability, capacity and booking requests.", icon: "door" },
  { href: "/found", label: "FindIt", text: "Lost and found, and lost phones.", icon: "key" },
  { href: "/connect", label: "Connect", text: "The circle, and PairUp walks.", icon: "users" },
];

export default function NotFound() {
  return (
    <>
      <PageHead
        eyebrow="404"
        title="This page is not part of CommonGround."
        blurb="The link may be old, or typed by hand. Everything the app does is on one of these pages."
      />
      <Section title="Where you can go" blurb="No dead ends.">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PLACES_TO_GO.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="card flex h-full items-start gap-3 p-5 transition-shadow hover:shadow-float">
                <span className="tile">
                  <Icon name={item.icon} size={22} />
                </span>
                <span>
                  <span className="block font-medium text-ink">{item.label}</span>
                  <span className="block text-sm text-ink-soft">{item.text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <ButtonLink href="/" variant="primary">
            <Icon name="home" size={18} />
            Back to the home page
          </ButtonLink>
        </div>
      </Section>
    </>
  );
}
