import type { Metadata } from "next";
import { PageHead, SampleNotice, Section, Steps } from "@/components/page";
import { ProfileView } from "@/components/profile";

export const metadata: Metadata = {
  title: "Profile and privacy",
  description:
    "Your profile: first name, role, what is shown about you, who you have blocked, a download of everything stored on this device, and a fresh start.",
};

export default function ProfilePage() {
  return (
    <>
      <PageHead
        eyebrow="Profile and privacy"
        title="You decide what this app knows about you."
        blurb="There is no account. A first name, a role and a few choices are kept in this browser and nowhere else. You can download everything, or start over."
      />
      <ProfileView />
      <Section id="privacy-notes" title="How your data is handled" blurb="Plain statements, each true of this app.">
        <Steps
          steps={[
            {
              title: "Kept on the device",
              text: "Everything sits in this browser: your profile, what you add, and your photos. Nothing is kept anywhere else.",
            },
            {
              title: "No account, no tracking",
              text: "No login, no email, no analytics script, no advertising ID. The only server calls are the app's own health check and, if you use it, AI structuring.",
            },
            {
              title: "First names only",
              text: "Nothing here is designed to hold a phone number, an address or an ID. Matching uses choices, not identity or location.",
            },
          ]}
        />
        <div className="mt-4">
          <SampleNotice />
        </div>
      </Section>
    </>
  );
}
