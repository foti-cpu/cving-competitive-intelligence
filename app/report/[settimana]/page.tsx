import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db.ts";
import { markdownHtml } from "@/lib/markdown.ts";
import type { Verifiche } from "@/lib/pipeline/report.ts";
import { dataOraIt, dbPronto, NessunDb } from "../../componenti.tsx";

export const dynamic = "force-dynamic";

export default async function Report({ params }: { params: Promise<{ settimana: string }> }) {
  if (!dbPronto()) return <NessunDb />;
  const { settimana } = await params;
  const [r] = await db()`select contenuto_md, stato, verifiche, created_at from weekly_reports where settimana = ${settimana}`;
  if (!r) notFound();
  const v = r.verifiche as Verifiche | null;
  return (
    <>
      <p className="sub">
        <Link href="/report">← Report</Link>
      </p>
      <h1>Report {settimana}</h1>
      <p className="sub">Generato automaticamente il {dataOraIt(r.created_at)}.</p>
      {r.stato !== "ok" && v && (
        <div className="avviso">
          Da revisionare: le verifiche automatiche non sono passate dopo due tentativi.
          <ul className="piccolo">
            {!v.sezioni && <li>mancano una o più delle 5 sezioni attese</li>}
            {!v.executive_summary_max_5 && <li>l&apos;Executive Summary non ha tra 1 e 5 bullet</li>}
            {v.competitor_mancanti.length > 0 && <li>competitor assenti dalla tabella: {v.competitor_mancanti.join(", ")}</li>}
            {v.link_inventati.length > 0 && <li>link non presenti nei segnali in input: {v.link_inventati.join(", ")}</li>}
          </ul>
        </div>
      )}
      <article className="report" dangerouslySetInnerHTML={{ __html: markdownHtml(r.contenuto_md) }} />
    </>
  );
}
