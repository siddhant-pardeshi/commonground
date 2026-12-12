import type { Metadata } from "next";
import { Suspense } from "react";
import { Notice, PageHead, SampleNotice, Section, Steps } from "@/components/page";
import { SpacesView } from "@/components/spaces";
import { ViewSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Find a space",
  description:
    "Study rooms, labs, meeting rooms and open shelters around the park: how full each one is, how many seats it holds, and whether you can request seats.",
};

export default function SpacesPage() {
  return (
    <>
      <PageHead
        eyebrow="SpaceFinder"
        title="Find a space with a free seat before you walk across the park."
        blurb="Study rooms, labs, meeting rooms and open shelters, each with how full it is right now, how many seats it holds and what it has. Request seats in the ones that take requests."
      />
      <Suspense
        fallback={
          <div className="shell mt-8">
            <ViewSkeleton lines={4} />
          </div>
        }
      >
        <SpacesView />
      </Suspense>

      <Section id="spaces-how" title="How SpaceFinder works" blurb="Three things, in order, and one thing it does not do.">
        <Steps
          steps={[
            {
              title: "See how full it is",
              text: "Each space shows seats free now, how the day usually fills up, and what is likely to change in the next hour.",
            },
            {
              title: "Check it suits you",
              text: "Capacity, opening hours, and whether it is quiet, has power sockets, Wi-Fi, shade or step-free access.",
            },
            {
              title: "Request seats",
              text: "Pick a day, a start and a length. The request is checked for free seats and recorded with a reference you can quote in person.",
            },
          ]}
        />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Notice icon="info">
            Availability is worked out from sample schedules. It is not a live feed from any venue, and a request does not hold seats.
          </Notice>
          <div className="md:justify-self-end md:self-center">
            <SampleNotice />
          </div>
        </div>
      </Section>
    </>
  );
}
