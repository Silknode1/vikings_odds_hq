import { GLOSSARY, exploreLinks } from "@/lib/stats/glossary";
import { pageData } from "@/lib/data";
import Link from "next/link";
import { notFound } from "next/navigation";

export function generateStaticParams() {
  return Object.values(GLOSSARY).filter((g) => g.heavy).map((g) => ({ slug: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: GLOSSARY[slug]?.title || "Explainer" };
}

export default async function ExplainPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = GLOSSARY[slug];
  if (!item) notFound();
  const page = await pageData();
  const links = exploreLinks(slug, "MIN");
  return (
    <article className="glass mx-auto max-w-3xl p-6 md:p-8">
      <p className="text-xs uppercase tracking-[0.18em] text-gold">Explainer</p>
      <h1 className="display mt-2 text-4xl">{item.title}</h1>
      <p className="mt-4 text-lg leading-relaxed">{item.plain}</p>
      <h2 className="display mt-6 text-2xl">Why it matters</h2>
      <p className="mt-2 leading-relaxed text-muted">{item.why}</p>
      <h2 className="display mt-6 text-2xl">How it’s computed</h2>
      <p className="mt-2 leading-relaxed text-muted">{item.how}</p>
      <h2 className="display mt-6 text-2xl">A current Vikings number</h2>
      <p className="mt-2 text-muted">
        From the {page.asOf} run: host a playoff game {page.head.hostAny}%, division {page.head.div}%, No. 1 seed {page.head.s1}%, win the NFC {page.head.winNfc}%, win the Super Bowl {page.head.winSb}%.
        The number that matches this page is the one whose definition you just read. The others are here so the scale is familiar.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {links.map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="rounded-full border border-white/15 px-3 py-1 text-sm text-gold">
            {l.label}
          </a>
        ))}
      </div>
      <p className="mt-6 text-sm">
        <Link href="/explain" className="text-gold">All explainers</Link>
      </p>
    </article>
  );
}
