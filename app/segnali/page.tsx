import Link from "next/link";
import { competitors } from "@/lib/config.ts";
import { db } from "@/lib/db.ts";
import { settimanaIso } from "@/lib/util.ts";
import { BadgeTipo, dataIt, dbPronto, NessunDb } from "../componenti.tsx";

export const dynamic = "force-dynamic";

const TIPI = ["release", "pricing_change", "partnership", "acquisizione", "hiring", "evento", "campagna", "opinione", "normativa", "recensione", "altro"];

type Filtri = { settimana?: string; competitor?: string; tipo?: string; scartati?: string; revisione?: string };

export default async function Segnali({ searchParams }: { searchParams: Promise<Filtri> }) {
  if (!(await dbPronto())) return <NessunDb />;
  const f = await searchParams;
  const settimana = f.settimana && /^\d{4}-W\d{2}$/.test(f.settimana) ? f.settimana : settimanaIso(new Date());
  const sql = db();
  const competitor = competitors.find((c) => c.id === f.competitor)?.id;
  const tipo = TIPI.includes(f.tipo ?? "") ? f.tipo : undefined;
  const scartati = f.scartati === "1";
  const revisione = f.revisione === "1";

  const righe = await sql`
    select s.id::int as id, s.titolo, s.riassunto, s.tipo, s.area, s.tema, s.sezione, s.soggetto, s.pertinente,
           s.rilevanza::float as rilevanza, s.confidenza::float as confidenza, s.fonte, s.link, s.data_evento,
           c.nome, r.motivo_scarto,
           (select count(*)::int from signal_feedback fb where fb.signal_id = s.id and not fb.pertinente) as segnalati_fuori_tema
    from signals s
    left join competitors c on c.id = s.competitor_id
    left join raw_items r on r.id = s.raw_item_id
    where s.settimana = ${settimana}
      and s.pertinente = ${!scartati}
      ${competitor ? sql`and s.competitor_id = ${competitor}` : sql``}
      ${tipo ? sql`and s.tipo = ${tipo}` : sql``}
      ${revisione ? sql`and s.confidenza < 0.6` : sql``}
    order by s.rilevanza desc nulls last, s.data_evento desc nulls last
    limit 300`;

  return (
    <>
      <h1>Segnali {settimana}</h1>
      <p className="sub">
        Riassunti e impatto sono generati automaticamente: un segnale critico va confermato da una persona prima di usarlo
        in un materiale esterno.
      </p>
      <form className="filtri">
        <input name="settimana" defaultValue={settimana} pattern="\d{4}-W\d{2}" aria-label="Settimana" size={9} />
        <select name="competitor" defaultValue={competitor ?? ""} aria-label="Competitor">
          <option value="">Tutti i competitor e i temi</option>
          {competitors.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <select name="tipo" defaultValue={tipo ?? ""} aria-label="Tipo">
          <option value="">Tutti i tipi</option>
          {TIPI.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select name="scartati" defaultValue={scartati ? "1" : ""} aria-label="Pertinenza">
          <option value="">Pertinenti</option>
          <option value="1">Scartati dal filtro</option>
        </select>
        <label className="riga piccolo">
          <input type="checkbox" name="revisione" value="1" defaultChecked={revisione} /> solo da revisionare
        </label>
        <button type="submit">Filtra</button>
      </form>

      {righe.length === 0 ? (
        <p className="muto">Nessun segnale con questi filtri.</p>
      ) : (
        <div className="tab">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Soggetto</th>
                <th>Tipo</th>
                <th>Segnale</th>
                <th className="num">Rilevanza</th>
              </tr>
            </thead>
            <tbody>
              {righe.map((s) => (
                <tr key={s.id}>
                  <td className="piccolo muto">{dataIt(s.data_evento)}</td>
                  <td>
                    {s.nome ?? s.soggetto ?? s.tema ?? "–"}
                    <div className="piccolo muto">{s.sezione}</div>
                  </td>
                  <td>
                    <BadgeTipo tipo={s.tipo} />
                    {s.area && <div className="piccolo muto">{s.area}</div>}
                  </td>
                  <td>
                    <Link href={`/segnali/${s.id}`}>{s.titolo}</Link>
                    <div className="piccolo muto">
                      {scartati ? s.motivo_scarto : s.riassunto}
                      {s.fonte ? ` · ${s.fonte}` : ""}
                    </div>
                    {s.confidenza !== null && s.confidenza < 0.6 && <span className="badge importante">da revisionare</span>}
                    {s.segnalati_fuori_tema > 0 && <span className="badge critico">segnalato fuori tema</span>}
                  </td>
                  <td className="num">{s.rilevanza?.toLocaleString("it-IT", { maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
