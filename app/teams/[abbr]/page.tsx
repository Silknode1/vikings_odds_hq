import { TeamProfile } from "@/components/TeamProfile";
import { standings } from "@/lib/data";
import { TEAM_META } from "@/lib/teams";

export const revalidate = 3600;

export async function generateStaticParams() {
  return (await standings())
    .filter((t) => TEAM_META[t.abbr])
    .map((t) => ({ abbr: t.abbr.toLowerCase() }));
}

export async function generateMetadata({ params }: { params: Promise<{ abbr: string }> }) {
  const { abbr } = await params;
  const team = (await standings()).find((t) => t.abbr === abbr.toUpperCase());
  return { title: team?.name || abbr.toUpperCase() };
}

export default async function TeamPage({ params }: { params: Promise<{ abbr: string }> }) {
  const { abbr } = await params;
  return <TeamProfile abbr={abbr.toUpperCase()} />;
}
