import type { Metadata } from "next";
import { StatsScreen } from "@/components/SiteStats";

export const metadata: Metadata = { title: "Statistics", robots: { index: false, follow: false } };

export default function StatsPage() {
  return <StatsScreen />;
}
