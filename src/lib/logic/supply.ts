/**
 * SupplyCircle arithmetic. Everything on screen is computed here from the
 * pledges and quotes, so the numbers are always the real sums.
 */
import { dayDiff, fmtINR, fmtQty, todayInIndia } from "../format";
import type { CoBuy, Pledge, Quote } from "../types";

export interface QuoteView extends Quote {
  unlocked: boolean;
  /** Unit price once this quote's flat delivery fee is shared across the pool. */
  landedUnit: number;
  /** Quantity still needed before this quote's minimum is met. */
  shortfall: number;
}

export interface CampaignMath {
  pooled: number;
  quotes: QuoteView[];
  /** The unlocked quote with the lowest landed cost. Null until a minimum is met. */
  best: QuoteView | null;
  /** The locked quote the circle is closest to unlocking. */
  next: QuoteView | null;
  /** The price in effect, or the projected price of the next tier. */
  unitPrice: number;
  /** The minimum that applies to `unitPrice`. */
  moq: number;
  deliveryFee: number;
  unlocked: boolean;
  /** Pooled quantity over the applicable minimum, capped at 1. */
  progress: number;
  phase: "building" | "reached" | "closed";
  /** The reference retail spend minus the circle's total cost, at the current or projected price. */
  circleSaving: number;
  circleSavingPercent: number;
}

export function campaignMath(
  campaign: CoBuy,
  quotes: Quote[],
  pledges: Pledge[],
  today: string = todayInIndia(),
): CampaignMath {
  const own = quotes.filter((q) => q.campaignId === campaign.id);
  const pooled = pledges.filter((p) => p.campaignId === campaign.id).reduce((sum, p) => sum + p.quantity, 0);

  const views: QuoteView[] = own.map((q) => ({
    ...q,
    unlocked: pooled > 0 && pooled >= q.moq,
    landedUnit: pooled > 0 ? q.unitPrice + q.deliveryFee / pooled : q.unitPrice,
    shortfall: Math.max(0, q.moq - pooled),
  }));

  const byLanded = (a: QuoteView, b: QuoteView) => a.landedUnit - b.landedUnit || a.unitPrice - b.unitPrice;
  const best = views.filter((q) => q.unlocked).sort(byLanded)[0] ?? null;
  const next =
    views
      .filter((q) => !q.unlocked)
      .sort((a, b) => a.shortfall - b.shortfall || a.unitPrice - b.unitPrice)[0] ?? null;
  const active = best ?? next;

  const unitPrice = active ? active.unitPrice : campaign.retailRef;
  const moq = active ? active.moq : 0;
  const deliveryFee = active ? active.deliveryFee : 0;
  const closed = dayDiff(today, campaign.deadline) < 0;
  const retailSpend = campaign.retailRef * pooled;
  const circleSaving = (campaign.retailRef - unitPrice) * pooled - deliveryFee;

  return {
    pooled,
    quotes: views,
    best,
    next,
    unitPrice,
    moq,
    deliveryFee,
    unlocked: best !== null,
    progress: moq > 0 ? Math.min(1, pooled / moq) : 0,
    phase: closed ? "closed" : best ? "reached" : "building",
    circleSaving,
    circleSavingPercent: retailSpend > 0 ? circleSaving / retailSpend : 0,
  };
}

export interface PledgeSavings {
  /** Retail price minus quoted price, before delivery. */
  gross: number;
  /** This pledge's share of the flat delivery fee, in proportion to quantity. */
  deliveryShare: number;
  total: number;
  /** Saving as a share of what the same quantity costs at the reference retail price. */
  percent: number;
  /** The quoted unit price plus this pledge's delivery share per unit. */
  effectiveUnit: number;
}

/** What a pledge of `qty` saves, given the pool it lands in. */
export function pledgeSavings(campaign: CoBuy, math: CampaignMath, qty: number): PledgeSavings {
  const gross = (campaign.retailRef - math.unitPrice) * qty;
  const deliveryShare = math.pooled > 0 ? (math.deliveryFee * qty) / math.pooled : 0;
  const total = gross - deliveryShare;
  const retail = campaign.retailRef * qty;
  return {
    gross,
    deliveryShare,
    total,
    percent: retail > 0 ? total / retail : 0,
    effectiveUnit: qty > 0 ? math.unitPrice + deliveryShare / qty : math.unitPrice,
  };
}

/** The plain-English working for the savings info panel. */
export function savingsExplanation(campaign: CoBuy, math: CampaignMath, qty: number): string[] {
  const s = pledgeSavings(campaign, math, qty);
  return [
    `Reference retail price: ${fmtRate(campaign.retailRef, campaign.unit)}. Quoted price: ${fmtRate(math.unitPrice, campaign.unit)}${math.unlocked ? "" : " (projected, the minimum is not met yet)"}.`,
    `Saving before delivery: (${fmtINR(campaign.retailRef)} − ${fmtINR(math.unitPrice)}) × ${fmtQty(qty, campaign.unit)} = ${fmtINR(s.gross, { alwaysPaise: true })}.`,
    `Delivery is a flat ${fmtINR(math.deliveryFee)} for the whole drop. Your share is in proportion to quantity: ${fmtINR(math.deliveryFee)} × ${fmtQty(qty, campaign.unit)} ÷ ${fmtQty(math.pooled, campaign.unit)} = ${fmtINR(s.deliveryShare, { alwaysPaise: true })}.`,
    `Estimated saving: ${fmtINR(s.gross, { alwaysPaise: true })} − ${fmtINR(s.deliveryShare, { alwaysPaise: true })} = ${fmtINR(s.total, { alwaysPaise: true })}.`,
  ];
}

function fmtRate(value: number, unit: string): string {
  return `${fmtINR(value)} / ${unit}`;
}

/** Totals across every open circle, for the impact strip. */
export function circleTotals(
  campaigns: CoBuy[],
  quotes: Quote[],
  pledges: Pledge[],
): { saving: number; pledged: number; cafes: number } {
  let saving = 0;
  let pledged = 0;
  const names = new Set<string>();
  for (const campaign of campaigns) {
    const math = campaignMath(campaign, quotes, pledges);
    if (math.phase === "closed" || !math.best) continue;
    saving += math.circleSaving;
    pledged += math.pooled;
    for (const p of pledges) if (p.campaignId === campaign.id) names.add(p.name);
  }
  return { saving, pledged, cafes: names.size };
}
