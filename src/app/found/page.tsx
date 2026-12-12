import type { Metadata } from "next";
import { Suspense } from "react";
import { FoundView } from "@/components/found";
import { Notice, PageHead, SampleNotice, Section, Steps } from "@/components/page";
import { ViewSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "FindIt",
  description:
    "Lost and found for the park: post a lost or found item with a photo and where it was last seen, see suggested matches, and claim an item by describing a detail only the owner knows.",
};

export default function FoundPage() {
  return (
    <>
      <PageHead
        eyebrow="FindIt"
        title="Lost things find their way back when everyone looks in one place."
        blurb="Post what you lost or what you found, with a photo and roughly where. Lost items are compared with found ones and told why they might match. A lost phone gets a recovery card with no phone number on it."
      />
      <Suspense
        fallback={
          <div className="shell mt-8">
            <ViewSkeleton lines={4} />
          </div>
        }
      >
        <FoundView />
      </Suspense>

      <Section id="findit-how" title="How FindIt works" blurb="Three rules that keep it honest.">
        <Steps
          steps={[
            {
              title: "One place to look",
              text: "Lost and found items sit in one searchable list, each with a photo, a colour, a brand and roughly where it was last seen.",
            },
            {
              title: "Suggestions, with reasons",
              text: "Each possible match shows why it was suggested: same kind of item, same colour, found nearby. Fixed rules, not AI, never a certainty.",
            },
            {
              title: "A detail kept back",
              text: "Whoever found an item keeps one detail to themselves. Only someone who can describe it can claim it.",
            },
          ]}
        />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Notice icon="shield">
            Never post a phone number, address or ID number. A lost phone gets a recovery code instead, so the finder says where it is without
            either side sharing contact details.
          </Notice>
          <div className="md:justify-self-end md:self-center">
            <SampleNotice />
          </div>
        </div>
      </Section>
    </>
  );
}
