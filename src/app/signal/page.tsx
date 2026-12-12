import type { Metadata } from "next";
import { Suspense } from "react";
import { Notice, PageHead, Section, Steps } from "@/components/page";
import { SignalForm } from "@/components/signal-form";
import { ViewSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Add a signal",
  description:
    "Describe a bench, a path or a problem in your own words. CommonGround structures it, with AI where that is switched on or entirely by hand, and nothing is published until you have checked every field.",
};

export default function SignalPage() {
  return (
    <>
      <PageHead
        eyebrow="Parkability + CivicSignal"
        title="Turn something you noticed into something neighbours can use."
        blurb="Write it, say it, or add a photo. The details become a structured card that you check field by field before it is published. AI can help draft it where it is switched on; by hand works just as well."
      />
      <Suspense
        fallback={
          <div className="shell mt-8 max-w-3xl">
            <ViewSkeleton />
          </div>
        }
      >
        <SignalForm />
      </Suspense>

      <Section id="signal-notes" title="What happens to what you write" blurb="A short list of promises the form keeps.">
        <Steps
          steps={[
            {
              title: "Nothing is guessed",
              text: "Anything the description does not say stays Not sure. When AI is switched off the form says so plainly, and no fields are filled for you.",
            },
            {
              title: "You confirm every field",
              text: "Whether a draft came from AI or from you, each field is editable. A note or report is only published from the final review step.",
            },
            {
              title: "It stays on this device",
              text: "Nothing is uploaded to a shared service. Photos, notes and reports live in this browser. An AI draft sends only the text you asked it to structure.",
            },
          ]}
        />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Notice icon="info">An observation describes conditions on the day. It is never a statement that a place is accessible or safe.</Notice>
          <Notice icon="alert">An issue report is a community record. It does not file an official complaint with the municipality.</Notice>
        </div>
      </Section>
    </>
  );
}
