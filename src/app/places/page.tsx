import type { Metadata } from "next";
import { Suspense } from "react";
import { PlacesView } from "@/components/places";
import { Notice, PageHead, SampleNotice, Section, Steps } from "@/components/page";
import { ViewSkeleton } from "@/components/ui";
import { DISCLAIMER_ISSUES, DISCLAIMER_OBSERVATIONS } from "@/lib/logic/signal";

export const metadata: Metadata = {
  title: "Places",
  description:
    "Comfort and access observations, and public-space issue reports, for the neighbourhood park. Shared by neighbours, never a certification.",
};

export default function PlacesPage() {
  return (
    <>
      <PageHead
        eyebrow="Parkability + CivicSignal"
        title="Know the park the way neighbours know it."
        blurb="A map shows where a place is. Neighbours know whether it is shaded, seated, step-free and clear today, and what needs fixing. Every note here is community guidance: useful, specific, and yours to check."
      />
      <Suspense
        fallback={
          <div className="shell mt-8">
            <ViewSkeleton />
          </div>
        }
      >
        <PlacesView />
      </Suspense>

      <Section id="reading" title="How to read this page" blurb="Two kinds of signal, each with its own honest label.">
        <Steps
          steps={[
            {
              title: "Comfort and access",
              text: "Structured observations from people who were there: surface, steps, seating, shade, drinking water and toilets. Filter for what matters to you, then look at the place yourself.",
            },
            {
              title: "Issue reports",
              text: "Something that needs attention, with a suggested next action. Anyone can publish one, edit their own and mark it resolved. Sharing it anywhere is up to you.",
            },
            {
              title: "Say when something is wrong",
              text: "Every note and report can be flagged as incorrect, unsafe or a duplicate. Flags are kept on your device.",
            },
          ]}
        />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Notice icon="info">{DISCLAIMER_OBSERVATIONS}</Notice>
          <Notice icon="alert">{DISCLAIMER_ISSUES}</Notice>
        </div>
        <div className="mt-3">
          <SampleNotice />
        </div>
      </Section>
    </>
  );
}
