import { HEAVY } from "@/lib/stats/glossary";
import Link from "next/link";

export const metadata = { title: "Explainers" };

export default function ExplainIndex() {
  return (
    <div>
      <h1 className="display text-4xl">Explainers</h1>
      <p className="mt-2 max-w-xl text-sm text-muted">The heavier stats have a page of their own. Every other number still opens the same kind of note from the dotted underline.</p>
      <ul className="mt-6 grid gap-3 md:grid-cols-2">
        {HEAVY.map((g) => (
          <li key={g.id}>
            <Link href={`/explain/${g.id}`} className="glass lift block p-4">
              <p className="text-lg">{g.title}</p>
              <p className="mt-1 text-sm text-muted">{g.plain}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
