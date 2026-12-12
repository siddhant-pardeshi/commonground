import type { Metadata } from "next";
import { ReportView } from "@/components/report";

export const metadata: Metadata = {
  title: "Build report",
  description:
    "What CommonGround is made of: eight modules on one spine, what runs for real, what is simulated, what is never done by design, the checks that were run, and where the code lives.",
};

export default function ReportPage() {
  return <ReportView />;
}
