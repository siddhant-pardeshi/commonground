"use client";
/**
 * Profile and privacy. There is no account: this is a small set of choices
 * kept on the device, a list of who is blocked, and two ways out (download
 * everything, or reset to the sample content).
 */
import { useState } from "react";
import { updateProfile, unblock } from "@/lib/actions";
import { tidiedName } from "@/lib/format";
import { useStore } from "@/lib/store";
import { ROLES, type Locale, type Role } from "@/lib/types";
import { Icon } from "./icons";
import { Notice } from "./page";
import { Avatar, Button, ButtonLink, ChoiceGroup, ConfirmDialog, Select, Stamp, TextInput, ViewSkeleton, useToast, cx } from "./ui";

const LOCALES: { id: Locale; label: string }[] = [
  { id: "en", label: "English" },
  { id: "mr", label: "मराठी" },
];

/** A switch that is a real button with a role and a state, and a label that names it. */
function SwitchRow({ label, text, checked, onChange }: { label: string; text: string; checked: boolean; onChange: (next: boolean) => void }) {
  const [id] = useState(() => `switch-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`);
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line py-4 last:border-0 last:pb-0 first:pt-0">
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer font-medium text-ink">
          {label}
        </label>
        <p className="mt-0.5 text-sm text-ink-soft">{text}</p>
      </div>
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative h-7 w-12 flex-none self-center rounded-full transition-colors motion-reduce:transition-none",
          checked ? "bg-forest" : "bg-line-strong",
        )}
      >
        <span className={cx("absolute top-1 h-5 w-5 rounded-full bg-surface transition-transform motion-reduce:transition-none", checked ? "left-6" : "left-1")} />
      </button>
    </div>
  );
}

export function ProfileView() {
  const { state, mode, update, reset } = useStore();
  const toast = useToast();
  // The typed name, or null while it is untouched.
  const [typedName, setTypedName] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  if (!state) {
    return (
      <div className="shell mt-8 max-w-3xl">
        <ViewSkeleton lines={5} />
      </div>
    );
  }

  const profile = state.profile;
  const firstName = typedName ?? profile.firstName;
  const blocked = profile.blockedIds.map((id) => state.intents.find((i) => i.id === id)).filter((person) => person !== undefined);
  const nameChanged = typedName !== null && tidiedName(typedName) !== profile.firstName;

  const saveName = () => {
    const tidied = tidiedName(firstName);
    if (!tidied) {
      toast("Add a first name before saving");
      return;
    }
    update((s) => updateProfile(s, { firstName: tidied }));
    setTypedName(null);
    toast("Name saved on this device");
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "commonground-data.json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast("Downloaded what is stored on this device");
  };

  return (
    <div className="shell mt-8 max-w-3xl space-y-6" data-tone="forest">
      <div className="card space-y-5 p-5 md:p-7">
        <div className="flex items-center gap-4">
          <Avatar name={profile.firstName} className="h-14 w-14 text-lg" />
          <div>
            <h2 className="text-2xl">{profile.firstName}</h2>
            <p className="text-sm text-ink-soft">A guest profile. There is no account, password or email address.</p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <TextInput
            label="First name"
            hint="Shown on what you publish, if you allow it below. Only ever a first name."
            value={firstName}
            onChange={(e) => setTypedName(e.target.value)}
            maxLength={24}
            autoComplete="given-name"
          />
          <Select label="I'm here as" options={ROLES} value={profile.role} onChange={(e) => update((s) => updateProfile(s, { role: e.target.value as Role }))} />
        </div>
        {nameChanged ? (
          <div>
            <Button variant="tone" onClick={saveName}>
              Save name
            </Button>
          </div>
        ) : null}

        <ChoiceGroup
          legend="Language"
          options={LOCALES}
          value={profile.locale}
          onChange={(locale) => update((s) => updateProfile(s, { locale }))}
          hint="Marathi is used for the share text on issue reports. The rest of the app is in English."
        />
      </div>

      <section className="card p-5 md:p-7" aria-labelledby="privacy-title">
        <h2 id="privacy-title" className="text-2xl">
          What is shown about you
        </h2>
        <div className="mt-3">
          <SwitchRow
            label="Show my first name on what I publish"
            text="Off means everything you publish appears as Someone. First names only, either way."
            checked={profile.consents.publicFirstName}
            onChange={(next) => update((s) => updateProfile(s, { consents: { publicFirstName: next } }))}
          />
          <SwitchRow
            label="Show sample content"
            text="Example suppliers, notes, reports, spaces, listings and people, each marked Sample. Off shows only what was added on this device."
            checked={profile.demoMode}
            onChange={(next) => {
              update((s) => updateProfile(s, { demoMode: next }));
              toast(next ? "Sample content shown" : "Sample content hidden");
            }}
          />
        </div>
      </section>

      <section className="card p-5 md:p-7" aria-labelledby="blocked-title">
        <h2 id="blocked-title" className="text-2xl">
          Blocked people
        </h2>
        <p className="mt-1 text-sm text-ink-soft">You are never matched with anyone on this list. They are not told.</p>
        {blocked.length ? (
          <ul className="mt-4 divide-y divide-line">
            {blocked.map((person) =>
              person ? (
                <li key={person.id} className="flex items-center gap-3 py-3">
                  <Avatar name={person.firstName} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{person.firstName}</p>
                    <p className="text-sm text-ink-soft">{person.source === "sample" ? "Sample participant" : "Joined on this device"}</p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => update((s) => unblock(s, person.id))}>
                    Unblock
                  </Button>
                </li>
              ) : null,
            )}
          </ul>
        ) : (
          <p className="well mt-4">Nobody is blocked. You can block someone from their card in the circle, on the Connect page.</p>
        )}
      </section>

      <section className="card p-5 md:p-7" aria-labelledby="storage-title">
        <h2 id="storage-title" className="text-2xl">
          Your data
        </h2>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          {mode === "device" ? "Saved in this browser." : "This browser would not save it, so changes last only until this tab closes."}
          <Stamp look={mode === "device" ? "ok" : "warn"}>{mode === "device" ? "On this device" : "Not saved"}</Stamp>
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
          <li>Everything you add stays in this browser: pledges, notes, reports, bookings, listings, photos and profile choices.</li>
          <li>Nothing is sent to a shared service. Other people cannot see it.</li>
          <li>Only if you use AI structuring is any text sent, to this app&apos;s own server, which forwards it to the model. Photos are sent only when a vision model is configured.</li>
          <li>Clearing this browser&apos;s site data removes all of it.</li>
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="secondary" onClick={download}>
            <Icon name="download" size={18} />
            Download my data
          </Button>
          <ButtonLink href="/report" variant="quiet">
            <Icon name="code" size={18} />
            How this app handles your data
          </ButtonLink>
        </div>
      </section>

      <section className="card p-5 md:p-7" aria-labelledby="reset-title">
        <h2 id="reset-title" className="text-2xl">
          Start over
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Removes everything added on this device and brings back the sample content. Your name, role and choices on this page are kept.
        </p>
        <div className="mt-4">
          <Button variant="accent" onClick={() => setConfirming(true)}>
            <Icon name="refresh" size={18} />
            Reset the app
          </Button>
        </div>
      </section>

      <Notice icon="info">
        Never store anyone&apos;s phone number, address or ID in this app, in any field. The fields are not designed for it, and nothing here needs
        it.
      </Notice>

      <ConfirmDialog
        open={confirming}
        title="Reset the app?"
        confirmLabel="Reset everything"
        cancelLabel="Keep my data"
        danger
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          const keptName = state.profile.firstName;
          reset();
          toast(`The app was reset. Your profile (${keptName}) was kept.`);
        }}
      >
        Notes, reports, pledges, bookings, listings, photos, circles and pairs added on this device are removed. This cannot be undone. Download
        your data first if you want a copy.
      </ConfirmDialog>
    </div>
  );
}
