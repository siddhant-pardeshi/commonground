import type { Metadata } from "next";
import { Suspense } from "react";
import { ConnectView } from "@/components/connect";
import { Notice, PageHead, SampleNotice, Section, Steps } from "@/components/page";
import { ViewSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Connect",
  description:
    "Touch Grass Together puts you in a small opt-in circle for ten minutes, with a mission and the reasons you were matched. PairUp lets two people who already know each other explore the park on a shared trail.",
};

export default function ConnectPage() {
  return (
    <>
      <PageHead
        eyebrow="Touch Grass Together + PairUp"
        title="Meet two or three people here for the same thing. Or walk with someone you already know."
        blurb="Join a small circle for ten minutes: first names only, a short mission, and the plain reasons you were put together. Or start a PairUp walk on one of the park's trails."
      />
      <Suspense
        fallback={
          <div className="shell mt-8">
            <ViewSkeleton lines={4} />
          </div>
        }
      >
        <ConnectView />
      </Suspense>

      <Section id="connect-how" title="How the matching works" blurb="A fixed scoring table, with the reasons shown.">
        <Steps
          steps={[
            {
              title: "You choose to join",
              text: "A first name, what you came for, your skills and your energy. Nothing is shared until you agree to the code of conduct.",
            },
            {
              title: "A small group, with reasons",
              text: "Two to four people whose choices work together. Every group lists why: same goal, a comfortable pace, shared skills.",
            },
            {
              title: "Easy to leave",
              text: "Stand up and go at any time. Report or block anyone from their card. A block stops matching and can be undone on your profile.",
            },
          ]}
        />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Notice icon="shield">
            This is not a dating feature. Meet inside the venue, keep to first names, and never share a phone number, address or photograph of
            someone else.
          </Notice>
          <div className="md:justify-self-end md:self-center">
            <SampleNotice />
          </div>
        </div>
      </Section>
    </>
  );
}
