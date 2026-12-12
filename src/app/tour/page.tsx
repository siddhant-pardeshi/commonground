import type { Metadata } from "next";
import { PageHead, Section, Steps } from "@/components/page";
import { TourView } from "@/components/tour";

export const metadata: Metadata = {
  title: "Tour",
  description:
    "Five real actions on this device: publish an access note, report an issue, join a co-buy, join the circle, and see what it added up to. Each step can be undone.",
};

export default function TourPage() {
  return (
    <>
      <PageHead
        eyebrow="Tour"
        title="Five steps, each one a real action. Each one undoable."
        blurb="This tour does things for real on this device: a note, a report, a pledge, a circle, and the numbers they add up to. It remembers what it created, so undoing a step never touches anything you added yourself."
      />
      <TourView />
      <Section id="tour-notes" title="Before you start" blurb="Three things to know.">
        <Steps
          steps={[
            {
              title: "Sample content is marked",
              text: "The tour uses sample scenarios and a sample analysis. Anything from the sample is marked Sample wherever it appears.",
            },
            {
              title: "Nothing leaves this device",
              text: "What the tour creates is stored in this browser. Nothing is published to other people or to any service.",
            },
            {
              title: "You are in charge",
              text: "Stop at any step. Undo one step or reset the whole tour from this page.",
            },
          ]}
        />
      </Section>
    </>
  );
}
