import { db } from "@/lib/db.ts";
import { DESCRIZIONE_JOB, JOBS } from "@/lib/jobs.ts";
import { haLlm, MODELLO } from "@/lib/llm.ts";
import { haFoglio } from "@/lib/pipeline/foglio.ts";
import { dataOraIt, dbPronto, NessunDb } from "../componenti.tsx";
import { EseguiJob } from "./EseguiJob.tsx";

export const dynamic = "force-dynamic";

function Voce({ ok, nome, nota }: { ok: boolean; nome: string; nota: string }) {
  return (
    <tr>
      <td>{nome}</td>
      <td>
        <span className={`badge ${ok ? "ok" : "muto"}`}>{ok ? "configurato" : "assente"}</span>
      </td>
      <td className="piccolo muto">{nota}</td>
    </tr>
  );
}

export default async function Stato() {
  const env = process.env;
  const configurazione = (
    <div className="tab">
      <table>
        <tbody>
          <Voce ok={dbPronto()} nome="DATABASE_URL" nota="PostgreSQL 14+ (Neon o Supabase, regione UE)" />
          <Voce ok={haLlm()} nome="ANTHROPIC_API_KEY" nota={`Classificazione, diff e report · modello ${MODELLO}`} />
          <Voce ok={Boolean(env.CRON_SECRET)} nome="CRON_SECRET" nota="Senza, i cron di Vercel ricevono 401" />
          <Voce ok={Boolean(env.SLACK_WEBHOOK_URL)} nome="SLACK_WEBHOOK_URL" nota="Senza, gli alert restano solo in dashboard" />
          <Voce ok={Boolean(env.FIRECRAWL_API_KEY)} nome="FIRECRAWL_API_KEY" nota="Senza, le pagine si scaricano direttamente (meno pulite)" />
          <Voce ok={haFoglio()} nome="Google Sheet" nota="GOOGLE_SERVICE_ACCOUNT_JSON + GOOGLE_SHEET_ID" />
          <Voce ok={Boolean(env.INGEST_TOKEN)} nome="INGEST_TOKEN" nota="Per inviare post LinkedIn e follower Instagram dal flusso attuale" />
          <Voce ok={Boolean(env.APP_URL)} nome="APP_URL" nota="Link alla dashboard negli alert Slack" />
        </tbody>
      </table>
    </div>
  );
  if (!dbPronto())
    return (
      <>
        <h1>Stato</h1>
        <NessunDb />
        {configurazione}
      </>
    );

  const sql = db();
  const [fonti, errori] = await Promise.all([
    sql`
      select s.tipo, count(*)::int as fonti, count(*) filter (where s.attiva)::int as attive,
             max(r.started_at) as ultima, count(r.*) filter (where r.esito = 'errore' and r.started_at > now() - interval '7 days')::int as errori_7g,
             coalesce(sum(r.items) filter (where r.started_at > now() - interval '7 days'), 0)::int as items_7g
      from sources s left join collector_runs r on r.source_id = s.id
      group by s.tipo order by s.tipo`,
    sql`
      select s.tipo, s.url, r.errore, r.started_at from collector_runs r join sources s on s.id = r.source_id
      where r.esito = 'errore' order by r.started_at desc limit 15`,
  ]);

  return (
    <>
      <h1>Stato del sistema</h1>
      <h2>Configurazione</h2>
      {configurazione}

      <h2>Fonti</h2>
      <div className="tab">
        <table>
          <thead>
            <tr>
              <th>Tipo</th>
              <th className="num">Attive / totali</th>
              <th>Ultima raccolta</th>
              <th className="num">Item 7 giorni</th>
              <th className="num">Errori 7 giorni</th>
            </tr>
          </thead>
          <tbody>
            {fonti.map((f) => (
              <tr key={f.tipo}>
                <td>{f.tipo}</td>
                <td className="num">
                  {f.attive} / {f.fonti}
                </td>
                <td className="piccolo">{f.ultima ? dataOraIt(f.ultima) : <span className="muto">mai</span>}</td>
                <td className="num">{f.items_7g}</td>
                <td className="num">{f.errori_7g || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="piccolo muto">
        LinkedIn e Instagram sono disattivati di proposito: nessuno scraping (docs/04, Note legali). I dati entrano da
        /api/ingest. Le fonti con URL “da verificare” in competitors.yaml restano spente finché non si confermano.
      </p>

      {errori.length > 0 && (
        <>
          <h2>Ultimi errori</h2>
          <div className="tab">
            <table>
              <tbody>
                {errori.map((e, i) => (
                  <tr key={i}>
                    <td className="piccolo muto">{dataOraIt(e.started_at)}</td>
                    <td>{e.tipo}</td>
                    <td className="piccolo" style={{ wordBreak: "break-all" }}>
                      {e.url}
                      <div className="muto">{e.errore}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2>Esegui ora</h2>
      <p className="piccolo muto">I job girano anche da soli secondo vercel.json. Ogni esecuzione dura al massimo 5 minuti.</p>
      <div className="griglia">
        {JOBS.map((j) => (
          <div className="card" key={j}>
            <div className="piccolo muto" style={{ marginBottom: 8 }}>
              {DESCRIZIONE_JOB[j]}
            </div>
            <EseguiJob job={j} etichetta={j} settimanale={j === "news" || j === "pagine"} />
          </div>
        ))}
      </div>
    </>
  );
}
