import type { Metadata } from "next";
import { ScrollEngine } from "@/components/edit/ScrollEngine";
import { HomeLoader } from "@/components/edit/HomeLoader";
import { Hero } from "@/components/edit/Hero";
import { VoiceOver } from "@/components/edit/VoiceOver";
import { Scenes } from "@/components/edit/Scenes";
import { Selects } from "@/components/edit/Selects";
import { Stage } from "@/components/edit/Stage";
import { TheEdit } from "@/components/edit/TheEdit";
import { RollCamera } from "@/components/edit/RollCamera";
import { Timeline } from "@/components/edit/Timeline";
import { Cursor } from "@/components/edit/Cursor";
import { Grain } from "@/components/edit/Grain";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/**
 * Sections render as direct children of <main> (ScrollEngine is a fragment),
 * so the Timeline's `main > section[data-clip]` and offsetTop reads hold.
 * Timeline mounts after the sections: its measure runs after Selects sizes itself.
 */
export default function Home() {
  return (
    <ScrollEngine>
      <HomeLoader />
      <Hero />
      <VoiceOver />
      <Scenes />
      <Selects />
      <Stage />
      <TheEdit />
      <RollCamera />
      <Timeline />
      <Cursor />
      <Grain />
    </ScrollEngine>
  );
}
