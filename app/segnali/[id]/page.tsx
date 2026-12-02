import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db.ts";
import { valuta } from "@/lib/pipeline/alerts.ts";
import { BadgeTipo, dataIt, dataOraIt, dbPronto, NessunDb } from "../../componenti.tsx";
import { prendiInCarico, registraFeedback } from "../actions.ts";

export const dynamic = "force-dynamic";

export default async function Segnale({ params }: { params: Promise<{ id: string }> }) {
  if (!(await dbPronto())) return <NessunDb />;
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const sql = db();
  const [s] = await sql`
    select s.*, s.id::int as id, s.rilevanza::float as rilevanza, s.confidenza::float as confidenza, c.nome,
           r.motivo_scarto, r.testo
    from signals s left join competitors c on c.id = s.competitor_id left join raw_items r on r.id = s.raw_item_id
    where s.id = ${id}`;
  if (!s) notFound();
  const [feedback, azioni, alert] = await Promise.all([
    sql`select utente, pertinente, nota, created_at from signal_feedback where signal_id = ${id} order by created_at`,
    sql`select reparto, descrizione, owner, stato, created_at from actions where signal_id = ${id} order by created_at`,
    sql`select livello, regola, canale, sent_at from alerts where signal_id = ${id}`,
  ]);
  const esito = valuta(s as never);

  return (
    <>
      <p className="sub">
        <Link href={`/segnali?settimana=${s.settimana}`}>← Segnali {s.settimana}</Link>
      </p>
      <h1>{s.titolo}</h1>
      <div className="riga" style={{ margin: "8px 0 16px" }}>
        <span className="badge muto">{s.nome ?? s.soggetto ?? s.tema ?? "Tema"}</span>
        <BadgeTipo tipo={s.tipo} />
        {s.area && <span className="badge muto">{s.area}</span>}
        {s.tema && <span className="badge muto">{s.tema}</span>}
        <span className="piccolo muto">
          {dataIt(s.data_evento)} · {s.fonte ?? "fonte n.d."} · rilevanza {s.rilevanza} · confidenza {s.confidenza}
        </span>
      </div>

      <div className="card">
        <p>
          <strong>Riassunto:</strong> {s.riassunto ?? "–"}
        </p>
        {s.impatto_cving && (
          <p>
            <strong>Impatto per CVing:</strong> {s.impatto_cving}
          </p>
        )}
        {!s.pertinente && (
          <p className="avviso">Scartato dal filtro di pertinenza: {s.motivo_scarto ?? "motivo non registrato"}</p>
        )}
        <p className="piccolo muto">
          Livello di alert:{" "}
          {"regola" in esito ? `${esito.livello} (regola ${esito.regola})` : `${esito.livello} — ${esito.motivo}`}
          {alert.map((a) => ` · inviato ${dataOraIt(a.sent_at)} su ${a.canale}`).join("")}
        </p>
        {s.link && /^https?:\/\//.test(s.link) && (
          <p>
            <a href={s.link} target="_blank" rel="noopener noreferrer">
              Apri la fonte ↗
            </a>
          </p>
        )}
      </div>

      <h2>È pertinente?</h2>
      <form action={registraFeedback} className="riga">
        <input type="hidden" name="signal_id" value={id} />
        <input name="nome" required placeholder="Il tuo nome" maxLength={80} size={14} aria-label="Il tuo nome" />
        <input name="nota" placeholder="Nota (facoltativa)" maxLength={1000} style={{ flex: "1 1 240px" }} />
        <button name="pertinente" value="1" type="submit">
          Pertinente
        </button>
        <button name="pertinente" value="0" type="submit">
          Non pertinente
        </button>
      </form>
      {feedback.length > 0 && (
        <ul className="piccolo">
          {feedback.map((f) => (
            <li key={f.utente}>
              {f.utente}: {f.pertinente ? "pertinente" : "non pertinente"}
              {f.nota ? ` — ${f.nota}` : ""} <span className="muto">({dataOraIt(f.created_at)})</span>
            </li>
          ))}
        </ul>
      )}

      <h2>Prendo in carico</h2>
      <form action={prendiInCarico} className="riga">
        <input type="hidden" name="signal_id" value={id} />
        <input name="nome" required placeholder="Il tuo nome" maxLength={80} size={14} aria-label="Il tuo nome" />
        <select name="reparto" defaultValue="Sales" aria-label="Reparto">
          {["Sales", "Marketing", "Product", "Operations", "Management"].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <input name="descrizione" required placeholder="Cosa faccio" maxLength={2000} style={{ flex: "1 1 280px" }} />
        <button className="primario" type="submit">
          Prendo in carico
        </button>
      </form>
      {azioni.length > 0 && (
        <ul className="piccolo">
          {azioni.map((a, i) => (
            <li key={i}>
              {a.reparto} · {a.owner}: {a.descrizione} <span className="badge muto">{a.stato}</span>
            </li>
          ))}
        </ul>
      )}

      {s.testo && (
        <>
          <h2>Testo raccolto</h2>
          <pre>{String(s.testo).slice(0, 6000)}</pre>
        </>
      )}
    </>
  );
}
