import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db.ts";
import { markdownHtml } from "@/lib/markdown.ts";
import { dataOraIt, dbPronto, NessunDb } from "../../componenti.tsx";

export const dynamic = "force-dynamic";

export default async function Report({ params }: { params: Promise<{ settimana: string }> }) {
  if (!(await dbPronto())) return <NessunDb />;
  const { settimana } = await params;
  const [r] = await db()`select contenuto_md, created_at from weekly_reports where settimana = ${settimana}`;
  if (!r) notFound();
  return (
    <>
      <p className="sub">
        <Link href="/report">← Report</Link>
      </p>
      <h1>Report {settimana}</h1>
      <p className="sub">Generato dai dati il {dataOraIt(r.created_at)}.</p>
      <article className="report" dangerouslySetInnerHTML={{ __html: markdownHtml(r.contenuto_md) }} />
    </>
  );
}
