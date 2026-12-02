import Link from "next/link";
import { competitors } from "@/lib/config.ts";
import { db } from "@/lib/db.ts";
import { metricheSettimana } from "@/lib/pipeline/metriche.ts";
import { settimanaIso, settimanaPrecedente } from "@/lib/util.ts";
import { Barra, BadgeTipo, dataOraIt, dbPronto, NessunDb, Percentuale } from "./componenti.tsx";

export const dynamic = "force-dynamic";

export default async function Panoramica({ searchParams }: { searchParams: Promise<{ settimana?: string }> }) {
  if (!(await dbPronto())) return <NessunDb />;
  const sp = await searchParams;
  const corrente = settimanaIso(new Date());
  const settimana = sp.settimana && /^\d{4}-W\d{2}$/.test(sp.settimana) ? sp.settimana : corrente;
  const sql = db();

  const [m, [code], alert, [rev]] = await Promise.all([
    metricheSettimana(sql, settimana),
    sql`select count(*) filter (where stato = 'da_classificare')::int as coda, count(*) filter (where stato = 'errore')::int as errori from raw_items`,
    sql`
      select a.livello, a.regola, a.sent_at, s.id::int as id, s.titolo, s.tipo, c.nome
      from alerts a join signals s on s.id = a.signal_id left join competitors c on c.id = s.competitor_id
      order by a.sent_at desc limit 8`,
    sql`select count(*)::int as n from signals where settimana = ${settimana} and pertinente and confidenza < 0.6`,
  ]);

  const monitorati = competitors.filter((c) => c.stato !== "escluso");
  const prec = settimanaPrecedente(settimana);

  return (
    <>
      <h1>Panoramica {settimana}</h1>
      <p className="sub">
        <Link href={`/?settimana=${prec}`}>← {prec}</Link>
        {settimana !== corrente && (
          <>
            {" · "}
            <Link href="/">settimana corrente</Link>
          </>
        )}
      </p>

      <div className="griglia">
        <div className="card kpi">
          <div className="v">{m.segnali.pertinenti}</div>
          <div className="l">segnali pertinenti</div>
        </div>
        <div className="card kpi">
          <div className="v">{m.segnali.scartati}</div>
          <div className="l">scartati come fuori tema</div>
        </div>
        <div className="card kpi">
          <div className="v">
            {m.copertura ? `${m.copertura.competitor_attivi}/${m.copertura.competitor_monitorati}` : "0"}
          </div>
          <div className="l">competitor con almeno un segnale</div>
        </div>
        <div className="card kpi">
          <div className="v">{code.coda}</div>
          <div className="l">
            item in coda di classificazione{code.errori ? ` · ${code.errori} in errore` : ""}
          </div>
        </div>
      </div>

      {rev.n > 0 && (
        <p className="avviso">
          {rev.n === 1 ? "1 segnale con confidenza sotto 0,6 aspetta" : `${rev.n} segnali con confidenza sotto 0,6 aspettano`} una
          revisione manuale:{" "}
          <Link href={`/segnali?settimana=${settimana}&revisione=1`}>rivedi</Link>.
        </p>
      )}
      {m.picchi_sov.length > 0 && (
        <p className="avviso">
          Picco di Share of Voice:{" "}
          {m.picchi_sov.map((p) => `${p.competitor} +${Math.round(p.variazione * 100)}% sulla media 4 settimane`).join("; ")}.
        </p>
      )}

      <h2>Competitor</h2>
      <div className="tab">
        <table>
          <thead>
            <tr>
              <th>Competitor</th>
              <th className="num">Share of Voice</th>
              <th></th>
              <th className="num">Media 4 sett.</th>
              <th className="num">AI Density</th>
              <th className="num">Follower IG</th>
            </tr>
          </thead>
          <tbody>
            {monitorati.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/segnali?settimana=${settimana}&competitor=${c.id}`}>{c.nome}</Link>
                  {c.stato === "candidato" && (
                    <span className="badge muto" style={{ marginLeft: 6 }}>
                      candidato
                    </span>
                  )}
                </td>
                <td className="num">
                  <Percentuale v={m.sov[c.id]} />
                </td>
                <td style={{ width: 140 }}>
                  <Barra v={m.sov[c.id] ?? 0} />
                </td>
                <td className="num">
                  <Percentuale v={m.sov_media_4w[c.id]} />
                </td>
                <td className="num">
                  <Percentuale v={m.ai_density[c.id]} />
                </td>
                <td className="num">
                  {c.instagram && m.instagram_var_pct[c.instagram] !== undefined
                    ? `${m.instagram_var_pct[c.instagram] > 0 ? "+" : ""}${m.instagram_var_pct[c.instagram].toLocaleString("it-IT")}%`
                    : "–"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Ultimi alert</h2>
      {alert.length === 0 ? (
        <p className="muto">Nessun alert inviato finora.</p>
      ) : (
        <div className="tab">
          <table>
            <tbody>
              {alert.map((a) => (
                <tr key={`${a.id}-${a.regola}`}>
                  <td>
                    <Link href={`/segnali/${a.id}`}>{a.titolo}</Link>
                    <div className="riga piccolo muto" style={{ marginTop: 4 }}>
                      <span className={`badge ${a.livello}`}>{a.livello}</span>
                      <BadgeTipo tipo={a.tipo} />
                      <span>
                        {a.nome ?? "Tema"} · {dataOraIt(a.sent_at)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
