"use client";
/**
 * FindIt. Lost and found, with matching that can explain itself.
 *
 * Suggestions come from fixed rules (kind, colour, place, date, shared
 * words), never from a model. A found item keeps one detail back, so only
 * someone who can describe it can claim it. A lost phone gets a recovery
 * card: a code and a public note, never a phone number or an address.
 */
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { addClaim, markReturned, publishListing, reportLostPhone, visible, withdrawListing } from "@/lib/actions";
import { fmtDate, relativeDay, tidiedName, todayInIndia, uid } from "@/lib/format";
import { listingCounts, suggestMatches, verifyClaim, type Match } from "@/lib/logic/lostfound";
import { PLACES, placeById } from "@/lib/seed";
import { saveMedia, useMedia, useStore } from "@/lib/store";
import { ITEM_CATEGORIES, ITEM_COLORS, type Claim, type ItemCategory, type ItemColor, type Listing } from "@/lib/types";
import { Icon } from "./icons";
import { Notice } from "./page";
import { renderRecoveryCard } from "./share-card";
import {
  Avatar,
  Button,
  Chip,
  ChoiceGroup,
  ConfirmDialog,
  Details,
  Dialog,
  EmptyState,
  PhotoPicker,
  Progress,
  QrCode,
  SampleTag,
  Select,
  Stamp,
  TextArea,
  TextInput,
  ViewSkeleton,
  useCopy,
  useNow,
  useOrigin,
  useToast,
} from "./ui";

type Tab = "found" | "lost" | "returned";
type Sheet = "view" | "claim" | "finder" | "card";

const SWATCH: Record<ItemColor, string> = {
  black: "#26292b",
  brown: "#6b4a2f",
  tan: "#c9a97a",
  blue: "#33688a",
  red: "#a8324f",
  green: "#2a6f4f",
  white: "#fffdf7",
  grey: "#8a8a86",
  silver: "#b8bcc0",
  gold: "#c9a227",
  pink: "#e08aa6",
  purple: "#7a3b8f",
  orange: "#d9772f",
  yellow: "#e2b53a",
  multicolor: "conic-gradient(#a8324f, #e2b53a, #2a6f4f, #33688a, #7a3b8f, #a8324f)",
  other: "repeating-linear-gradient(45deg, #e4dac8 0 4px, #8a7f6f 4px 8px)",
};

/** Ten or more digits run together, or anything shaped like an email. */
function looksLikeContactDetail(text: string): boolean {
  return /\d{10,}/.test(text.replace(/[\s-]/g, "")) || /\S+@\S+/.test(text);
}

function Photo({ photoId, alt }: { photoId?: string; alt: string }) {
  const src = useMedia(photoId);
  if (!src) {
    return (
      <span className="tile" aria-hidden="true">
        <Icon name="image" size={22} />
      </span>
    );
  }
  return (
    <>
      {/* The person's own photo, kept on this device. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="h-24 w-24 flex-none rounded-tile border border-line object-cover" />
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-2.5">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-right font-medium">{children}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Claiming a found item                                               */
/* ------------------------------------------------------------------ */

function OwnerClaimDialog({ listing, lostId, onClose }: { listing: Listing; lostId?: string; onClose: () => void }) {
  const { state, update } = useStore();
  const [name, setName] = useState(state?.profile.firstName ?? "");
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<"verified" | "pending" | null>(null);
  const place = placeById(listing.placeId);

  const submit = () => {
    if (!answer.trim()) return;
    const verified = verifyClaim(listing, answer);
    update((s) => addClaim(s, { listingId: listing.id, lostId, kind: "owner", name: tidiedName(name), answer: answer.trim() }));
    setResult(verified ? "verified" : "pending");
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={result === "verified" ? "Verified" : result === "pending" ? "Claim saved for review" : "Describe the item to claim it"}
      description={result ? undefined : listing.title}
      footer={
        result ? (
          <Button variant="tone" onClick={onClose} autoFocus>
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Back
            </Button>
            <Button variant="tone" onClick={submit} disabled={!answer.trim()}>
              Send claim
            </Button>
          </>
        )
      }
    >
      {result === "verified" ? (
        <div className="space-y-3" role="status">
          <p className="text-[15px] text-ink">Your description matches the detail the finder kept back.</p>
          <Notice icon="info">
            Ask for it where it was handed in, near {place?.name}. The finder is not notified yet; show them this screen.
          </Notice>
        </div>
      ) : result === "pending" ? (
        <div role="status">
          <Notice icon="alert">
            That does not match the detail the finder kept back. The claim is saved as pending for the finder to review.
            Nothing has been sent anywhere.
          </Notice>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-ink-soft">{listing.description}</p>
          <TextInput label="Your first name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} />
          <TextArea
            label="A detail only the owner would know"
            hint="The finder kept one detail back and never published it. Describe it: the lining, what is inside, a mark or sticker."
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            maxLength={200}
          />
          <Notice icon="shield">Never write a phone number, address or ID number here.</Notice>
        </div>
      )}
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Finding a lost phone                                                */
/* ------------------------------------------------------------------ */

function FinderDialog({ listing, initialCode, onClose }: { listing: Listing; initialCode: string; onClose: () => void }) {
  const { state, update } = useStore();
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState(state?.profile.firstName ?? "");
  const [placeId, setPlaceId] = useState(listing.placeId);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = () => {
    const typed = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (listing.recoveryCode && typed !== listing.recoveryCode) {
      setError("That code does not match this phone's card. Check the card and try again.");
      return;
    }
    if (looksLikeContactDetail(note)) {
      setError("Keep phone numbers and email addresses out of the note. Say where the phone can be collected instead.");
      return;
    }
    const where = placeById(placeId)?.name ?? "the park";
    update((s) =>
      addClaim(s, {
        listingId: listing.id,
        kind: "finder",
        name: tidiedName(name),
        answer: typed,
        note: `Can be collected at ${where}.${note.trim() ? ` ${note.trim()}` : ""}`,
      }),
    );
    setDone(true);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={done ? "Thank you" : "You found this phone"}
      description={listing.phone?.look ? `A phone, ${listing.phone.look.toLowerCase()}` : undefined}
      footer={
        done ? (
          <Button variant="tone" onClick={onClose} autoFocus>
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Back
            </Button>
            <Button variant="tone" onClick={submit}>
              Tell the owner where it is
            </Button>
          </>
        )
      }
    >
      {done ? (
        <div className="space-y-3" role="status">
          <p className="text-[15px] text-ink">The owner will see where the phone can be collected.</p>
          <Notice icon="info">
            You are acting as the finder here, on the same device. With a shared service this would happen on their phone.
          </Notice>
        </div>
      ) : (
        <div className="space-y-5">
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
          {!initialCode ? (
            <TextInput
              label="Code on the owner's card"
              hint="Six characters, printed large on the recovery card."
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={8}
              autoComplete="off"
            />
          ) : null}
          <TextInput label="Your first name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} />
          <Select
            label="Where can it be collected"
            options={PLACES.map((p) => ({ id: p.id, label: p.name }))}
            value={placeId}
            onChange={(e) => setPlaceId(e.target.value)}
          />
          <TextArea
            label="Anything else (optional)"
            hint="Shown to the owner. Do not include a phone number, an address or an email."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={160}
          />
        </div>
      )}
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* The recovery card                                                   */
/* ------------------------------------------------------------------ */

function RecoveryCard({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const { state } = useStore();
  const origin = useOrigin();
  const toast = useToast();
  const copy = useCopy();
  const code = listing.recoveryCode ?? "";
  const link = `${origin}/found?ref=${code}`;
  const place = placeById(listing.placeId);
  const finderClaims = state?.claims.filter((c) => c.listingId === listing.id && c.kind === "finder") ?? [];

  const download = async () => {
    const file = await renderRecoveryCard({
      code,
      look: `A phone, ${listing.phone?.look.toLowerCase() ?? "lost in the park"}`,
      note: listing.phone?.finderNote,
      where: place?.name ?? "the park",
      date: fmtDate(listing.date),
      link,
    });
    if (!file) {
      toast("This browser could not draw the card.");
      return;
    }
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "phone-recovery-card.png";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Recovery card"
      description="Show it to park staff, or post it where someone who finds the phone will see it."
      footer={
        <>
          <Button variant="secondary" onClick={() => void download()}>
            <Icon name="download" size={18} />
            Download
          </Button>
          <Button variant="tone" onClick={() => copy(link, "Link copied")} disabled={!origin}>
            <Icon name="link" size={18} />
            Copy link
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="well text-center">
          <p className="caption">Recovery code</p>
          <p className="display num mt-1 tracking-[0.1em] text-rose">{code}</p>
          <p className="mt-2 text-[15px] text-ink">A phone, {listing.phone?.look.toLowerCase()}</p>
          {listing.phone?.finderNote ? <p className="mt-1 text-sm">{listing.phone.finderNote}</p> : null}
        </div>

        {origin ? (
          <div className="flex flex-col items-center gap-2">
            <QrCode value={link} size={168} label="Code that opens the finder page for this phone" />
            <p className="caption num max-w-xs break-words text-center">{link}</p>
          </div>
        ) : null}

        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-soft">
          <li>Whoever finds the phone scans the code, opens the link, or enters the six characters in FindIt.</li>
          <li>They say where it can be collected. You see that here.</li>
          <li>The card carries no phone number and no address, so it is safe to post.</li>
        </ol>

        {finderClaims.length ? (
          <div className="space-y-2" role="status">
            {finderClaims.map((claim) => (
              <p key={claim.id} className="notice">
                <Icon name="check" size={18} />
                <span>
                  <span className="font-medium text-ink">{claim.name} has it. </span>
                  {claim.note}
                </span>
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* One listing                                                         */
/* ------------------------------------------------------------------ */

/** A found item suggested for something lost, with any claim already made on it. */
function MatchItem({ match, claim, onClaim }: { match: Match; claim?: Claim; onClaim: () => void }) {
  const found = match.found;
  return (
    <li className="rounded-tile border border-line p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{found.title}</p>
          <p className="text-sm text-ink-soft">
            {placeById(found.placeId)?.name} · {fmtDate(found.date)}
          </p>
        </div>
        <span className="tag num" aria-label={`Match score ${match.score} out of 100`}>
          {match.score}
        </span>
      </div>
      <Progress value={match.score / 100} label={`How well ${found.title} matches`} />
      <ul className="mt-2.5 flex flex-wrap gap-1.5">
        {match.reasons.map((reason) => (
          <li key={reason.text} className="tag">
            {reason.text}
          </li>
        ))}
      </ul>
      {claim ? (
        <p className="notice mt-3" role="status">
          <Icon name="clock" size={18} />
          <span>Claim sent as {claim.name}. It is waiting for the finder to confirm, because the detail did not match yet.</span>
        </p>
      ) : null}
      <Button variant="secondary" size="sm" className="mt-3" onClick={onClaim}>
        {claim ? "Describe it again" : "This is mine"}
      </Button>
    </li>
  );
}

function ListingDialog({ listing, today, initialSheet, initialCode, onClose }: { listing: Listing; today: string; initialSheet: Sheet; initialCode: string; onClose: () => void }) {
  const { state, update } = useStore();
  const toast = useToast();
  const [sheet, setSheet] = useState<Sheet>(initialSheet);
  const [claimTarget, setClaimTarget] = useState<Listing | null>(null);
  const [confirming, setConfirming] = useState<"returned" | "withdraw" | null>(null);

  const back = () => setSheet("view");
  if (sheet === "claim" && claimTarget) {
    return <OwnerClaimDialog listing={claimTarget} lostId={listing.kind === "lost" ? listing.id : undefined} onClose={back} />;
  }
  if (sheet === "finder") return <FinderDialog listing={listing} initialCode={initialCode} onClose={back} />;
  if (sheet === "card") return <RecoveryCard listing={listing} onClose={back} />;
  if (!state) return null;

  const place = placeById(listing.placeId);
  const isLostPhone = listing.kind === "lost" && Boolean(listing.recoveryCode);
  const returned = listing.status === "resolved";
  const matches = listing.kind === "lost" ? suggestMatches(state.listings, listing.id) : [];
  const finderClaims = state.claims.filter((c) => c.listingId === listing.id && c.kind === "finder");
  // The newest claim comes first, so the first one seen for an item is the one to show.
  const ownerClaims = new Map<string, Claim>();
  for (const claim of state.claims) {
    if (claim.kind === "owner" && !ownerClaims.has(claim.listingId)) ownerClaims.set(claim.listingId, claim);
  }
  const verifiedClaim = state.claims.find((c) => c.kind === "owner" && c.lostId === listing.id && c.status === "verified");

  return (
    <>
      <Dialog
        open
        onClose={onClose}
        title={listing.title}
        description={listing.kind === "found" ? "Handed in by a neighbour" : "Listed by its owner"}
        footer={
          <>
            {listing.mine && !returned ? (
              <Button variant="quiet" onClick={() => setConfirming("withdraw")}>
                <Icon name="trash" size={18} />
                Withdraw
              </Button>
            ) : null}
            {listing.mine && !returned ? (
              <Button variant="secondary" onClick={() => setConfirming("returned")}>
                <Icon name="check" size={18} />
                {listing.kind === "lost" ? "I got it back" : "Handed over"}
              </Button>
            ) : null}
            {!returned && listing.kind === "found" ? (
              <Button
                variant="tone"
                onClick={() => {
                  setClaimTarget(listing);
                  setSheet("claim");
                }}
              >
                This is mine
              </Button>
            ) : null}
            {!returned && isLostPhone && listing.mine ? (
              <Button variant="tone" onClick={() => setSheet("card")}>
                <Icon name="qr" size={18} />
                Recovery card
              </Button>
            ) : null}
            {!returned && isLostPhone && !listing.mine ? (
              <Button variant="tone" onClick={() => setSheet("finder")}>
                I found this phone
              </Button>
            ) : null}
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Stamp look={listing.kind === "found" ? "ok" : "warn"}>{listing.kind === "found" ? "Found" : "Lost"}</Stamp>
            {returned ? <Stamp look="ok">Returned</Stamp> : null}
            {listing.source === "sample" ? <SampleTag /> : null}
            {listing.mine ? <span className="caption">Published from this device</span> : null}
          </div>

          <div className="flex gap-4">
            <Photo photoId={listing.photoId} alt={`Photo of ${listing.title}`} />
            <p className="min-w-0 text-[15px] leading-relaxed text-ink">{listing.description}</p>
          </div>

          <dl className="grid gap-x-6 text-sm sm:grid-cols-2">
            <Row label="Where">{listing.kind === "found" ? `Handed in near ${place?.name}` : `Last seen near ${place?.name}`}</Row>
            <Row label="When">
              {fmtDate(listing.date)} ({relativeDay(listing.date, today)})
            </Row>
            {listing.color ? (
              <Row label="Colour">
                <span aria-hidden="true" className="h-4 w-4 rounded-full border border-line-strong" style={{ background: SWATCH[listing.color] }} />
                {ITEM_COLORS.find((c) => c.id === listing.color)?.label}
              </Row>
            ) : null}
            {listing.brand ? <Row label="Brand">{listing.brand}</Row> : null}
            <Row label="Posted by">
              <Avatar name={listing.author} />
              {listing.author}
            </Row>
          </dl>

          {isLostPhone ? (
            <div className="space-y-3">
              <p className="well">
                <span className="caption block">What it looks like</span>
                A phone, {listing.phone?.look.toLowerCase()}.
              </p>
              {listing.phone?.finderNote ? (
                <p className="well">
                  <span className="caption block">Note for whoever finds it</span>
                  {listing.phone.finderNote}
                </p>
              ) : null}
              {finderClaims.length ? (
                <div role="status" className="space-y-2">
                  {finderClaims.map((claim) => (
                    <p key={claim.id} className="notice">
                      <Icon name="check" size={18} />
                      <span>
                        <span className="font-medium text-ink">{claim.name} says they have it. </span>
                        {claim.note}
                      </span>
                    </p>
                  ))}
                </div>
              ) : listing.mine ? (
                <p className="text-sm text-ink-soft">Nobody has reported finding it yet.</p>
              ) : null}
              {listing.mine ? (
                <p className="text-sm text-ink-soft">
                  Your recovery code is <span className="num font-medium text-ink">{listing.recoveryCode}</span>. Share it through the card, not in a
                  public post on its own.
                </p>
              ) : null}
            </div>
          ) : null}

          {listing.kind === "found" ? (
            returned ? (
              <Notice icon="check">Claimed, and verified against the detail the finder kept back.</Notice>
            ) : (
              <Notice icon="shield">
                The finder kept one detail back. Only someone who can describe it can claim this item.
              </Notice>
            )
          ) : null}

          {listing.kind === "lost" && !isLostPhone ? (
            returned ? (
              <Notice icon="check">
                {verifiedClaim
                  ? `Found: your claim on ${state.listings.find((l) => l.id === verifiedClaim.listingId)?.title ?? "the matching item"} was verified against the detail the finder kept back.`
                  : "Marked as back with you."}
              </Notice>
            ) : (
              <section aria-labelledby="found-matches-title">
                <h3 id="found-matches-title" className="text-lg">
                  Possible matches
                </h3>
                <p className="caption">Suggestions from fixed rules: kind, colour, place, date and shared words. Not AI, and not a certainty.</p>
                {matches.length ? (
                  <ul className="mt-3 space-y-3">
                    {matches.map((match) => (
                      <MatchItem
                        key={match.found.id}
                        match={match}
                        claim={ownerClaims.get(match.found.id)}
                        onClaim={() => {
                          setClaimTarget(match.found);
                          setSheet("claim");
                        }}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="well mt-3">No likely matches yet. New found items are compared with this one as they are added.</p>
                )}
              </section>
            )
          ) : null}
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirming !== null}
        title={confirming === "withdraw" ? "Withdraw this listing?" : confirming === "returned" ? (listing.kind === "lost" ? "Mark it as back with you?" : "Mark it as handed over?") : ""}
        confirmLabel={confirming === "withdraw" ? "Withdraw it" : "Yes, mark it"}
        danger={confirming === "withdraw"}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming === "withdraw") {
            update((s) => withdrawListing(s, listing.id));
            toast("Listing withdrawn");
            onClose();
          } else if (confirming === "returned") {
            update((s) => markReturned(s, listing.id));
            toast(listing.kind === "lost" ? "Marked as back with you" : "Marked as handed over");
          }
        }}
      >
        {confirming === "withdraw"
          ? "The listing is removed from this device. This cannot be undone."
          : "It moves to Returned. You can still read it there."}
      </ConfirmDialog>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Posting an item                                                     */
/* ------------------------------------------------------------------ */

type Kind = "lost" | "found";
const KINDS: { id: Kind; label: string }[] = [
  { id: "lost", label: "I lost something" },
  { id: "found", label: "I found something" },
];

interface Form {
  kind: Kind;
  category: ItemCategory | "";
  title: string;
  description: string;
  color: string;
  brand: string;
  placeId: string;
  date: string;
  photo?: string;
  hiddenDetail: string;
  look: string;
  finderNote: string;
}

function NewListingDialog({ today, onClose, onCreated }: { today: string; onClose: () => void; onCreated: (id: string, sheet: Sheet) => void }) {
  const { update } = useStore();
  const [typed, setTyped] = useState<Partial<Form>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const form: Form = {
    kind: "lost",
    category: "",
    title: "",
    description: "",
    color: "",
    brand: "",
    placeId: "",
    date: today,
    hiddenDetail: "",
    look: "",
    finderNote: "",
    ...typed,
  };
  const patch = (changes: Partial<Form>) => setTyped((t) => ({ ...t, ...changes }));

  const lostPhone = form.kind === "lost" && form.category === "phone";

  const submit = async () => {
    const problems: string[] = [];
    if (!form.category) problems.push("Choose what kind of item it is.");
    if (!form.placeId) problems.push("Choose roughly where.");
    if (!form.title.trim()) problems.push("Give it a short title.");
    if (!form.description.trim()) problems.push("Describe it.");
    if (form.kind === "found" && !form.hiddenDetail.trim()) problems.push("Keep one detail back, so only the owner can claim it.");
    if (lostPhone && !form.look.trim()) problems.push("Say what the phone looks like.");
    if (lostPhone && looksLikeContactDetail(form.finderNote)) {
      problems.push("Take the phone number or email address out of the note. Say where the phone can be handed in instead.");
    }
    setErrors(problems);
    if (problems.length) return;

    setSaving(true);
    const photoId = form.photo ? await saveMedia(form.photo).catch(() => undefined) : undefined;
    const common = {
      kind: form.kind,
      date: form.date,
      category: form.category as ItemCategory,
      title: form.title.trim(),
      description: form.description.trim(),
      color: (form.color || undefined) as ItemColor | undefined,
      brand: form.brand.trim() || undefined,
      placeId: form.placeId,
      photoId,
    };

    if (lostPhone) {
      // The action builds the listing; its id is needed to open the recovery card.
      let createdId = "";
      update((s) => {
        const result = reportLostPhone(s, { look: form.look, finderNote: form.finderNote, placeId: form.placeId, date: form.date });
        createdId = result.listing.id;
        return result.state;
      });
      setSaving(false);
      onCreated(createdId, "card");
      return;
    }

    const id = uid("lst");
    update((s) => publishListing(s, { ...common, hiddenDetail: form.kind === "found" ? form.hiddenDetail.trim() : undefined }, { id }));
    setSaving(false);
    onCreated(id, "view");
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Post an item"
      description="It is stored on this device. Leave out phone numbers, addresses and ID numbers."
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="tone" onClick={() => void submit()} disabled={saving}>
            <Icon name="check" size={18} />
            {saving ? "Saving…" : "Post it"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {errors.length ? (
          <div role="alert">
            <Notice icon="alert">{errors.join(" ")}</Notice>
          </div>
        ) : null}
        <ChoiceGroup<Kind> legend="What happened" options={KINDS} value={form.kind} onChange={(kind) => patch({ kind })} />
        <ChoiceGroup<ItemCategory | ""> legend="What is it" options={ITEM_CATEGORIES} value={form.category} onChange={(category) => patch({ category })} />
        <TextInput label="Short title" value={form.title} onChange={(e) => patch({ title: e.target.value })} maxLength={80} placeholder="Brown leather wallet" />
        <TextArea
          label="Describe it"
          hint="What someone else would recognise it by. If you found it, leave one detail out and keep it for the next field."
          value={form.description}
          onChange={(e) => patch({ description: e.target.value })}
          maxLength={400}
        />
        {form.kind === "found" ? (
          <TextArea
            label="One detail you keep back"
            hint="Never shown to anyone. The owner has to describe it to claim the item: the lining, what is inside, a sticker."
            value={form.hiddenDetail}
            onChange={(e) => patch({ hiddenDetail: e.target.value })}
            maxLength={200}
          />
        ) : null}
        {lostPhone ? (
          <>
            <TextInput
              label="What the phone looks like"
              hint="Case, colour, a crack or sticker. No lock-screen passcode, ever."
              value={form.look}
              onChange={(e) => patch({ look: e.target.value })}
              maxLength={80}
            />
            <TextArea
              label="Note for whoever finds it (public)"
              hint="Say where it can be handed in. This note is printed on a card anyone can read, so no phone number, address or email."
              value={form.finderNote}
              onChange={(e) => patch({ finderNote: e.target.value })}
              maxLength={160}
            />
          </>
        ) : null}
        <div className="grid gap-5 sm:grid-cols-2">
          <Select
            label="Colour"
            options={[{ id: "", label: "Not sure" }, ...ITEM_COLORS]}
            value={form.color}
            onChange={(e) => patch({ color: e.target.value })}
          />
          <TextInput label="Brand or make (optional)" value={form.brand} onChange={(e) => patch({ brand: e.target.value })} maxLength={40} />
          <Select
            label="Roughly where"
            options={[{ id: "", label: "Choose an area" }, ...PLACES.map((p) => ({ id: p.id, label: p.name }))]}
            value={form.placeId}
            onChange={(e) => patch({ placeId: e.target.value })}
          />
          <TextInput label="When" type="date" max={today} value={form.date} onChange={(e) => patch({ date: e.target.value })} />
        </div>
        <PhotoPicker value={form.photo} onChange={(photo) => patch({ photo })} />
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* The page view                                                       */
/* ------------------------------------------------------------------ */

export function FoundView() {
  const { state } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const now = useNow();
  const toast = useToast();

  const [tab, setTab] = useState<Tab>("found");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [place, setPlace] = useState("");
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [adding, setAdding] = useState<boolean | null>(null);
  /** The sheet to open first after posting: the recovery card for a lost phone. */
  const [firstSheet, setFirstSheet] = useState<Sheet | null>(null);

  if (!state || !now) {
    return (
      <div className="shell mt-8" data-tone="rose">
        <ViewSkeleton lines={4} />
      </div>
    );
  }

  const today = todayInIndia(now);
  const listings = visible(state.listings, state.profile.demoMode);
  const counts = listingCounts(listings);

  // A recovery-card link opens that phone straight away, on the finder's side.
  const refCode = params.get("ref");
  const byCode = refCode ? listings.find((l) => Boolean(l.recoveryCode) && l.recoveryCode === refCode.toUpperCase()) : undefined;
  const open = byCode ?? (pickedId ? listings.find((l) => l.id === pickedId) : undefined) ?? null;
  const showAdd = adding ?? params.get("new") === "1";

  const needle = query.trim().toLowerCase();
  const shown = listings
    .filter((l) => (tab === "returned" ? l.status === "resolved" : l.kind === tab && l.status !== "resolved"))
    .filter((l) => category === "" || l.category === category)
    .filter((l) => place === "" || l.placeId === place)
    .filter((l) => !needle || `${l.title} ${l.description} ${l.brand ?? ""}`.toLowerCase().includes(needle))
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));

  const closeDetail = () => {
    setPickedId(null);
    setFirstSheet(null);
    if (refCode) router.replace("/found", { scroll: false });
  };
  const closeAdd = () => {
    setAdding(false);
    if (params.get("new")) router.replace("/found", { scroll: false });
  };

  const emptyText =
    tab === "found" ? "Nothing has been handed in yet" : tab === "lost" ? "Nothing is listed as lost" : "Nothing has been returned yet";

  return (
    <div data-tone="rose">
      <div className="shell mt-8 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Chip pressed={tab === "found"} onClick={() => setTab("found")}>
            Found <span className="num opacity-80">{counts.found}</span>
          </Chip>
          <Chip pressed={tab === "lost"} onClick={() => setTab("lost")}>
            Lost <span className="num opacity-80">{counts.lost}</span>
          </Chip>
          <Chip pressed={tab === "returned"} onClick={() => setTab("returned")}>
            Returned <span className="num opacity-80">{counts.returned}</span>
          </Chip>
          <span className="flex-1" />
          <Button variant="accent" onClick={() => setAdding(true)}>
            <Icon name="plus" size={18} />
            Post an item
          </Button>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <TextInput label="Search" type="search" placeholder="wallet, keys, blue ring" value={query} onChange={(e) => setQuery(e.target.value)} className="w-full sm:w-72" />
          <Select
            label="Kind of item"
            options={[{ id: "", label: "All kinds" }, ...ITEM_CATEGORIES]}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <Select label="Where" options={[{ id: "", label: "Anywhere" }, ...PLACES.map((p) => ({ id: p.id, label: p.name }))]} value={place} onChange={(e) => setPlace(e.target.value)} />
        </div>

        <Notice icon="info">
          Listings are stored in this browser only for now. Nobody else can see them yet.
        </Notice>
      </div>

      <div className="shell mt-6">
        {shown.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {shown.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="card flex w-full items-center gap-4 p-4 text-left transition-shadow hover:shadow-float"
                  onClick={() => setPickedId(item.id)}
                  aria-label={`Open ${item.title}`}
                >
                  <Photo photoId={item.photoId} alt="" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <Stamp look={item.status === "resolved" ? "ok" : item.kind === "found" ? "tone" : "warn"}>
                        {item.status === "resolved" ? "Returned" : item.kind === "found" ? "Found" : "Lost"}
                      </Stamp>
                      {item.category === "phone" ? <Stamp look="danger">Phone</Stamp> : null}
                      {item.source === "sample" ? <SampleTag /> : null}
                    </span>
                    <span className="mt-1.5 block font-medium text-ink">{item.title}</span>
                    <span className="block text-sm text-ink-soft">
                      {placeById(item.placeId)?.name} · {relativeDay(item.date, today)}
                    </span>
                  </span>
                  <Icon name="chevron-right" size={18} className="flex-none text-ink-faint" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="search" title={emptyText} action={<Button variant="secondary" onClick={() => setAdding(true)}>Post an item</Button>}>
            {needle || category || place ? "Try clearing the search and filters." : `Use "Post an item" to add the first ${tab === "found" ? "found" : tab === "lost" ? "lost" : "returned"} item.`}
          </EmptyState>
        )}

        <Details summary="How suggestions are worked out">
          <p>
            Each found item is compared with a lost one by fixed rules: same kind of item, same or similar colour, found in the same or a nearby
            area, found within two weeks, shared words, same brand. Each rule adds points, and only items above 25 are suggested. It is not AI, and
            a suggestion is only a reason to look closer.
          </p>
          <p>A found item always keeps one detail private. A claim counts only when the claimant describes that detail.</p>
        </Details>
      </div>

      {open ? (
        <ListingDialog
          key={open.id}
          listing={open}
          today={today}
          initialSheet={firstSheet ?? (byCode ? (open.mine ? "card" : "finder") : "view")}
          initialCode={byCode ? (byCode.recoveryCode ?? "") : ""}
          onClose={closeDetail}
        />
      ) : null}

      {showAdd ? (
        <NewListingDialog
          today={today}
          onClose={closeAdd}
          onCreated={(id, sheet) => {
            setAdding(false);
            if (params.get("new")) router.replace("/found", { scroll: false });
            toast(sheet === "card" ? "Phone listed. Share the recovery card." : "Posted on this device");
            if (id) {
              setFirstSheet(sheet);
              setPickedId(id);
            }
          }}
        />
      ) : null}
    </div>
  );
}
