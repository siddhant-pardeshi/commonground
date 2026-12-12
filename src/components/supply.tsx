"use client";
/**
 * SupplyCircle. Every number here is computed by `lib/logic/supply` from the
 * pledges and quotes in the state; nothing is hard-coded for display.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { commitPledge, saveQuote, visible, withdrawPledge, type QuoteInput } from "@/lib/actions";
import { fmtDate, fmtINR, fmtQty, plural, relativeDay } from "@/lib/format";
import { campaignMath, pledgeSavings, savingsExplanation, type QuoteView } from "@/lib/logic/supply";
import { useStore } from "@/lib/store";
import type { CoBuy, Pledge, Quote } from "@/lib/types";
import { Icon } from "./icons";
import { Avatar, Button, ButtonLink, Details, EmptyState, Progress, SampleTag, Stamp, TextInput, ViewSkeleton, useToast } from "./ui";

function PledgeRow({ name, quantity, unit, mine }: { name: string; quantity: number; unit: string; mine: boolean }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className="flex min-w-0 items-center gap-3">
        <Avatar name={name} />
        <span className="truncate text-[15px]">
          {name}
          {mine ? <span className="caption ml-2">your pledge</span> : null}
        </span>
      </span>
      <span className="num text-[15px] font-medium">{fmtQty(quantity, unit)}</span>
    </li>
  );
}

function QuoteTable({ quotes, unit }: { quotes: QuoteView[]; unit: string }) {
  if (!quotes.length) {
    return <p className="well">No quotes yet. A supplier can add the first one below.</p>;
  }
  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">Supplier quotes for this co-buy</caption>
        <thead>
          <tr>
            <th scope="col">Supplier</th>
            <th scope="col">Unit price</th>
            <th scope="col">Minimum</th>
            <th scope="col">Delivery</th>
            <th scope="col">Lead time</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {quotes.map((quote) => (
            <tr key={quote.id} data-active={quote.unlocked}>
              <th scope="row">
                {quote.supplierName}
                <span className="block text-xs font-normal text-ink-soft">{quote.quality}</span>
                {quote.source === "sample" ? <span className="stamp mt-1">Sample</span> : null}
              </th>
              <td>
                <span className="font-medium">{fmtINR(quote.unitPrice)}</span>
                <span className="block text-xs text-ink-soft">per {unit}</span>
              </td>
              <td>{fmtQty(quote.moq, unit)}</td>
              <td>{fmtINR(quote.deliveryFee)}</td>
              <td>{quote.leadTime}</td>
              <td>
                {quote.unlocked ? (
                  <Stamp look="ok">Unlocked</Stamp>
                ) : (
                  <span className="text-ink-soft">
                    {fmtQty(quote.shortfall, unit)} to go
                  </span>
                )}
                <span className="block text-xs text-ink-soft">{fmtINR(quote.landedUnit, { alwaysPaise: true })} / {unit} with delivery</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function CampaignCard({ campaign, quotes, pledges }: { campaign: CoBuy; quotes: Quote[]; pledges: Pledge[] }) {
  const { update } = useStore();
  const math = campaignMath(campaign, quotes, pledges);
  const mine = pledges.find((p) => p.campaignId === campaign.id && p.mine);
  const headline =
    math.phase === "reached" ? "Minimum reached" : math.phase === "closed" ? "Circle closed" : `${fmtQty(math.moq - math.pooled, campaign.unit)} to unlock the price`;

  return (
    <article className="card flex flex-col gap-4 p-5" data-tone="moss">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">Co-buy · per {campaign.unit}</p>
          <h3 className="mt-1 text-2xl">{campaign.ingredient}</h3>
        </div>
        {campaign.source === "sample" ? <SampleTag /> : null}
      </div>
      <p className="text-sm text-ink-soft">{campaign.notes}</p>

      <div>
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-medium text-ink">{headline}</span>
          <span className="num text-ink-soft">
            {fmtQty(math.pooled, campaign.unit)} of {fmtQty(math.moq, campaign.unit)}
          </span>
        </div>
        <Progress value={math.progress} label={`Pledged towards the minimum for ${campaign.ingredient}`} />
        <p className="caption mt-2">
          Closes {fmtDate(campaign.deadline)} ({relativeDay(campaign.deadline)}) ·{" "}
          {math.unlocked ? "price unlocked" : "price is a projection until the minimum is met"}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        <div>
          <dt className="caption">Quoted price</dt>
          <dd className="num font-medium text-ink">
            {fmtINR(math.unitPrice)}
            <span className="font-normal text-ink-faint"> / {campaign.unit}</span>
          </dd>
        </div>
        <div>
          <dt className="caption">Reference retail</dt>
          <dd className="num text-ink-soft line-through">
            {fmtINR(campaign.retailRef)}
            <span className="font-normal text-ink-faint"> / {campaign.unit}</span>
          </dd>
        </div>
        <div>
          <dt className="caption">{math.unlocked ? "Circle saving" : "Projected saving"}</dt>
          <dd className="num font-medium text-moss">{fmtINR(math.circleSaving)}</dd>
        </div>
      </dl>

      {mine ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <Icon name="check" size={18} className="text-moss" />
          You have pledged {fmtQty(mine.quantity, campaign.unit)}.
          <button
            type="button"
            className="btn btn-quiet btn-sm -my-1"
            onClick={() => {
              update((s) => withdrawPledge(s, campaign.id));
            }}
          >
            Withdraw interest
          </button>
        </p>
      ) : null}

      <ButtonLink href={`/buy?c=${campaign.id}`} variant="tone" className="mt-auto">
        Compare quotes and pledge
      </ButtonLink>
    </article>
  );
}

/* ------------------------------------------------------------------ */

function readQuantity(raw: string): number | null {
  const value = Number(raw);
  return raw.trim() !== "" && Number.isFinite(value) && value > 0 && value <= 100_000 ? Math.round(value * 100) / 100 : null;
}

function SupplierQuoteForm({ campaign }: { campaign: CoBuy }) {
  const { state, update } = useStore();
  const toast = useToast();
  const [supplierName, setSupplierName] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [moq, setMoq] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [leadTime, setLeadTime] = useState("");
  const [quality, setQuality] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!state) return null;

  const submit = () => {
    const input: QuoteInput = {
      campaignId: campaign.id,
      supplierName,
      unitPrice: Number(unitPrice),
      moq: Number(moq),
      deliveryFee: Number(deliveryFee || 0),
      leadTime,
      quality,
    };
    if (!supplierName.trim()) return setError("Say which supplier this quote is from.");
    if (!(input.unitPrice > 0)) return setError("Unit price has to be more than zero.");
    if (!(input.moq > 0)) return setError("The minimum quantity has to be more than zero.");
    if (!(input.deliveryFee >= 0)) return setError("Delivery fee cannot be negative.");
    update((s) => saveQuote(s, input));
    setError(null);
    toast("Quote saved on this device");
    setUnitPrice("");
    setMoq("");
    setQuality("");
  };

  return (
    <Details summary="Supplier: add or edit a quote">
      <form
        className="grid gap-3 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <TextInput label="Supplier name" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} required maxLength={40} />
        <TextInput label="Unit price (₹)" inputMode="decimal" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} placeholder={fmtINR(campaign.retailRef)} required />
        <TextInput label={`Minimum quantity (${campaign.unit})`} inputMode="decimal" value={moq} onChange={(e) => setMoq(e.target.value)} required />
        <TextInput label="Delivery fee (₹, whole drop)" inputMode="decimal" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} hint="A flat fee for everyone, shared in proportion to quantity." />
        <TextInput label="Lead time" value={leadTime} onChange={(e) => setLeadTime(e.target.value)} placeholder="Next day" maxLength={30} />
        <TextInput label="Quality or notes" value={quality} onChange={(e) => setQuality(e.target.value)} placeholder="Grade A, 20 kg crates" maxLength={80} />
        {error ? (
          <p className="error md:col-span-2" role="alert">
            {error}
          </p>
        ) : null}
        <div className="md:col-span-2">
          <Button type="submit">Save quote</Button>
        </div>
      </form>
    </Details>
  );
}

/* ------------------------------------------------------------------ */

function CampaignDetail({ campaign, presetQty, tour }: { campaign: CoBuy; presetQty: number | null; tour: boolean }) {
  const { state, update } = useStore();
  const toast = useToast();
  const [quantity, setQuantity] = useState(presetQty ? String(presetQty) : "");
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ quantity: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (presetQty) panelRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [presetQty]);

  if (!state) return <ViewSkeleton />;
  const demo = state.profile.demoMode;
  const quotes = visible(state.quotes, demo);
  const pledges = visible(state.pledges, demo);
  const math = campaignMath(campaign, quotes, pledges);
  const mine = pledges.find((p) => p.campaignId === campaign.id && p.mine);

  const qty = readQuantity(quantity);
  const others = pledges.filter((p) => p.campaignId === campaign.id && !p.mine);
  const preview = qty ? campaignMath(campaign, quotes, [...others, { id: "preview", campaignId: campaign.id, name: "You", quantity: qty, createdAt: "", mine: true, source: "community" }]) : null;
  const savings = preview ? pledgeSavings(campaign, preview, qty as number) : null;

  const commit = () => {
    if (!qty) return setError("Enter a quantity of one or more.");
    if (!name.trim()) return setError("Add a name for the kitchen or person pledging.");
    update((s) => commitPledge(s, { campaignId: campaign.id, name, quantity: qty as number, preferredDate: date || undefined }, tour ? "cobuy" : undefined));
    setError(null);
    setConfirmation({ quantity: qty });
    toast("Interest recorded. This is not an order or a payment.");
  };

  const committed = mine && confirmation ? pledgeSavings(campaign, math, mine.quantity) : null;

  return (
    <div data-tone="moss">
      <Link href="/buy" className="btn btn-quiet -ml-3">
        <Icon name="arrow-left" size={18} />
        All co-buys
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Co-buy · per {campaign.unit}</p>
          <h2 className="mt-1">
            {campaign.ingredient}
            {campaign.source === "sample" ? <SampleTag className="ml-3 align-middle" /> : null}
          </h2>
          <p className="mt-2 text-[15px] text-ink-soft">
            Closes {fmtDate(campaign.deadline)} ({relativeDay(campaign.deadline)}). {campaign.notes}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Stamp look={math.phase === "closed" ? "plain" : math.phase === "reached" ? "ok" : "warn"}>
            {math.phase === "closed" ? "Closed" : math.phase === "reached" ? "MOQ reached" : "Building the circle"}
          </Stamp>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="card p-5" aria-labelledby="pledges-title">
            <h3 id="pledges-title" className="text-xl">
              Pledged so far
            </h3>
            <p className="num mt-1 text-3xl font-medium text-moss">
              {fmtQty(math.pooled, campaign.unit)}
              <span className="ml-2 text-base font-normal text-ink-soft">of {fmtQty(math.moq, campaign.unit)} needed</span>
            </p>
            <div className="mt-3">
              <Progress value={math.progress} label={`Pledged towards the minimum for ${campaign.ingredient}`} />
            </div>
            <ul className="mt-3 divide-y divide-line border-t border-line">
              {pledges
                .filter((p) => p.campaignId === campaign.id)
                .map((p) => (
                  <PledgeRow key={p.id} name={p.name} quantity={p.quantity} unit={campaign.unit} mine={p.mine} />
                ))}
            </ul>
            <p className="caption mt-3">
              {plural(pledges.filter((p) => p.campaignId === campaign.id).length, "kitchen")} in the circle
              {demo && pledges.some((p) => p.source === "sample") ? " · includes sample pledges" : ""}
            </p>
          </section>

          <section className="card p-5" aria-labelledby="quotes-title">
            <h3 id="quotes-title" className="text-xl">
              Compare supplier quotes
            </h3>
            <p className="mt-1 text-sm text-ink-soft">The lowest landed cost that has reached its minimum is the price in effect.</p>
            <div className="mt-4">
              <QuoteTable quotes={math.quotes} unit={campaign.unit} />
            </div>
          </section>

          <SupplierQuoteForm campaign={campaign} />
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <div ref={panelRef} className="card p-5" data-tone="moss">
            <h3 className="text-xl">{mine && !confirmation ? "Update your interest" : "Pledge a quantity"}</h3>
            <p className="mt-1 text-sm text-ink-soft">A pledge is interest, not a payment and not an order. You can withdraw it at any time.</p>

            {mine && confirmation ? (
              <div className="mt-4 space-y-4" role="status">
                <div className="rounded-tile bg-ok-tint p-4 text-sm text-ink">
                  <p className="flex items-center gap-2 font-medium text-ok">
                    <Icon name="check" size={20} />
                    Interest recorded
                  </p>
                  <p className="mt-1">Nothing has been bought. The circle closes {fmtDate(campaign.deadline)}; someone then confirms with the supplier.</p>
                </div>
                <dl className="space-y-2 text-[15px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-soft">Your pledge</dt>
                    <dd className="num font-medium">
                      {fmtQty(mine.quantity, campaign.unit)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-soft">Price in effect</dt>
                    <dd className="num font-medium">
                      {fmtINR(math.unitPrice)} / {campaign.unit}
                      {math.unlocked ? "" : " (projected)"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-soft">Your delivery share</dt>
                    <dd className="num">{committed ? fmtINR(committed.deliveryShare, { alwaysPaise: true }) : "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-soft">Estimated saving</dt>
                    <dd className="num font-medium text-moss">{committed ? `${fmtINR(committed.total, { alwaysPaise: true })} (${Math.round(committed.percent * 100)}%)` : "—"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-soft">Circle total</dt>
                    <dd className="num font-medium">
                      {fmtQty(math.pooled, campaign.unit)} · {math.phase === "reached" ? "minimum reached" : "minimum not reached yet"}
                    </dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href="/buy" variant="secondary">
                    Back to all co-buys
                  </ButtonLink>
                  <Button
                    variant="quiet"
                    onClick={() => {
                      update((s) => withdrawPledge(s, campaign.id));
                      setConfirmation(null);
                      toast("Interest withdrawn");
                    }}
                  >
                    Withdraw interest
                  </Button>
                </div>
              </div>
            ) : (
              <form
                className="mt-4 space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  commit();
                }}
              >
                <TextInput
                  label={`Quantity (${campaign.unit})`}
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />
                <TextInput label="Restaurant, cafe or your name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Kitchen Seven" maxLength={40} required />
                <TextInput label="Preferred delivery date (optional)" type="date" value={date} onChange={(e) => setDate(e.target.value)} />

                {error ? (
                  <p className="error" role="alert">
                    {error}
                  </p>
                ) : null}

                {preview && savings ? (
                  <div className="well" aria-live="polite">
                    <dl className="num space-y-1.5 text-ink">
                      <div className="flex justify-between gap-3">
                        <dt>After your pledge</dt>
                        <dd className="font-medium">
                          {fmtQty(preview.pooled, campaign.unit)} of {fmtQty(preview.moq, campaign.unit)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt>Price</dt>
                        <dd className="font-medium">
                          {fmtINR(preview.unitPrice)} / {campaign.unit}
                          {preview.unlocked ? "" : " projected"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt>Your cost with delivery</dt>
                        <dd className="font-medium">{fmtINR(savings.effectiveUnit * (qty as number), { alwaysPaise: true })}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt>Estimated saving</dt>
                        <dd className="font-medium text-moss">
                          {savings.total >= 0 ? fmtINR(savings.total, { alwaysPaise: true }) : `no saving (${fmtINR(savings.total, { alwaysPaise: true })})`}
                        </dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-sm text-ink-soft">
                      {preview.phase === "reached" ? (
                        <span className="font-medium text-moss">This pledge would reach the minimum and unlock the price.</span>
                      ) : (
                        <>
                          Still {fmtQty(preview.moq - preview.pooled, campaign.unit)} short of the minimum. The saving is a projection until then.
                        </>
                      )}
                    </p>
                  </div>
                ) : null}

                <Button type="submit" variant="tone" className="w-full">
                  Commit interest
                </Button>
                <p className="caption">Non-binding. No payment is taken and no order is placed.</p>
              </form>
            )}

            <div className="mt-4">
              <Details summary="How the saving is worked out">
                <ol className="list-decimal space-y-1.5 pl-4">
                  {savingsExplanation(
                    campaign,
                    preview ?? math,
                    qty ?? mine?.quantity ?? 1,
                  ).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
                <p className="mt-2">Assumes everyone in the circle pays the quoted price and splits the flat delivery fee in proportion to quantity.</p>
              </Details>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function SupplyView() {
  const { state } = useStore();
  const params = useSearchParams();
  const campaignId = params.get("c");
  const presetQty = readQuantity(params.get("pledge") ?? "");
  // The demo tour prefills a pledge and remembers what it created.
  const tour = params.get("tour") === "1";

  if (!state) {
    return (
      <div className="shell mt-10">
        <ViewSkeleton />
      </div>
    );
  }

  const demo = state.profile.demoMode;
  const campaigns = visible(state.campaigns, demo);
  const selected = campaignId ? campaigns.find((c) => c.id === campaignId) : undefined;

  if (campaignId) {
    return (
      <div className="shell mt-8">
        {selected ? (
          <CampaignDetail key={selected.id} campaign={selected} presetQty={presetQty} tour={tour} />
        ) : (
          <EmptyState icon="cart" title="That co-buy is not on this device" action={<ButtonLink href="/buy">See all co-buys</ButtonLink>}>
            {demo ? "It may have closed, or it was hidden when sample content was switched off." : "Turn on sample content in your profile to see it."}
          </EmptyState>
        )}
      </div>
    );
  }

  const supplierFirst = state.profile.role === "supplier";
  const open = campaigns.filter((c) => campaignMath(c, state.quotes, state.pledges).phase !== "closed");

  return (
    <div className="shell mt-8" data-tone="moss">
      {supplierFirst ? (
        <section className="card mb-8 p-5">
          <h2 className="text-xl">Supplier view</h2>
          <p className="mt-1 text-sm text-ink-soft">Open a co-buy to add or edit a quote. Quotes you add are saved on this device and marked as yours.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {campaigns.map((c) => (
              <ButtonLink key={c.id} href={`/buy?c=${c.id}`} variant="secondary" size="sm">
                {c.ingredient}
              </ButtonLink>
            ))}
          </div>
        </section>
      ) : null}

      {campaigns.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {campaigns.map((campaign) => (
            <CampaignCard key={campaign.id} campaign={campaign} quotes={state.quotes} pledges={state.pledges} />
          ))}
        </div>
      ) : (
        <EmptyState icon="cart" title="No co-buys yet">
          Pledge interest in a co-buy and it will show here. Turn on sample content in your profile to see some examples.
        </EmptyState>
      )}

      <p className="caption mt-6">
        {open.length} open {open.length === 1 ? "circle" : "circles"}
        {demo ? " · prices and pledges marked Sample are examples" : ""}
      </p>
    </div>
  );
}
