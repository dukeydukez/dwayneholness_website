import type { Metadata } from "next";
import TimelineExperience from "@/components/timeline/TimelineExperience";
import "./timeline.css";

export const metadata: Metadata = {
  title: "Time Capsoul",
  description:
    "Thirty-eight years of Dwayne Winston Holness, laid out as a timeline you can scrub.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function TimelinePage() {
  return <TimelineExperience />;
}
