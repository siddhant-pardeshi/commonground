import { Suspense } from "react";
import { PageHead, Section, Steps, Notice } from "@/components/page";
import { SupplyView } from "@/components/supply";
import { ViewSkeleton } from "@/components/ui";

export const metadata = {
  title: "Buy together",
  description:
    "Pool interest with nearby kitchens to reach a supplier's wholesale minimum. Compare quotes, pledge a quantity, and see the real saving.",
};

export default function BuyPage() {
  return (
    <>
      <PageHead
        eyebrow="SupplyCircle"
        title="Buy together. Pay the wholesale price."
        blurb="One small kitchen rarely reaches a supplier's minimum. A circle of neighbours does. Compare quotes, pledge what you need, and watch the minimum and the saving update from the real numbers."
      />
      <Suspense
        fallback={
          <div className="shell mt-8">
            <ViewSkeleton />
          </div>
        }
      >
        <SupplyView />
      </Suspense>

      <Section title="How group buying works" id="how-it-works" blurb="An interest-coordination tool. Nothing here is a marketplace checkout.">
        <Steps
          steps={[
            {
              title: "Open or join a circle",
              text: "Each circle is one ingredient from nearby suppliers, with a minimum quantity, a delivery fee and a closing date.",
            },
            {
              title: "Compare and pledge",
              text: "See every quote side by side, then pledge the quantity you would take. A pledge is interest only: no payment, no order.",
            },
            {
              title: "Reach the minimum together",
              text: "Pledges add up. When they cross a supplier's minimum, that price unlocks and the circle's saving is worked out from the real totals.",
            },
          ]}
        />
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          <Notice icon="shield">
            A pledge is non-binding interest. It is not a purchase, a contract or a delivery booking, and suppliers give no guarantee until someone confirms with them directly.
          </Notice>
          <Notice icon="sparkles">
            Suppliers, cafés, prices and pledges marked Sample are examples. Reference retail prices are stated examples too, not live market rates.
          </Notice>
        </div>
      </Section>
    </>
  );
}
