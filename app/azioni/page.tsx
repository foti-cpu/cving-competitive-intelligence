import Link from "next/link";
import { db } from "@/lib/db.ts";
import { dataIt, dbPronto, NessunDb, Percentuale } from "../componenti.tsx";
import { aggiornaAzione } from "../segnali/actions.ts";

export const dynamic = "force-dynamic";

export default async function Azioni() {
  if (!(await dbPronto())) return <NessunDb />;
  const sql = db();
  const [azioni, tasso] = await Promise.all([
    sql`
      select a.id::int as id, a.reparto, a.descrizione, a.owner, a.stato, a.created_at, s.id::int as signal_id, s.titolo
      from actions a left join signals s on s.id = a.signal_id
      order by (a.stato in ('fatta','scartata')), a.created_at desc limit 300`,
    sql`select reparto, tasso_azione::float as tasso, proposte::int from v_azioni order by reparto`,
  ]);
  return (
    <>
      <h1>Azioni</h1>
      <p className="sub">Azioni prese in carico dai segnali. Il tasso alimenta la metrica action_rate (docs/03).</p>
      {tasso.length > 0 && (
        <div className="griglia" style={{ marginBottom: 20 }}>
          {tasso.map((t) => (
            <div className="card kpi" key={t.reparto}>
              <div className="v">
                <Percentuale v={t.tasso} />
              </div>
              <div className="l">
                {t.reparto} · {t.proposte} azioni
              </div>
            </div>
          ))}
        </div>
      )}
      {azioni.length === 0 ? (
        <p className="muto">Nessuna azione ancora: si creano dalla pagina di un segnale con “Prendo in carico”.</p>
      ) : (
        <div className="tab">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Reparto</th>
                <th>Azione</th>
                <th>Owner</th>
                <th>Stato</th>
              </tr>
            </thead>
            <tbody>
              {azioni.map((a) => (
                <tr key={a.id}>
                  <td className="piccolo muto">{dataIt(a.created_at)}</td>
                  <td>{a.reparto}</td>
                  <td>
                    {a.descrizione}
                    {a.signal_id && (
                      <div className="piccolo">
                        <Link href={`/segnali/${a.signal_id}`}>{a.titolo}</Link>
                      </div>
                    )}
                  </td>
                  <td>{a.owner}</td>
                  <td>
                    <form action={aggiornaAzione} className="riga">
                      <input type="hidden" name="action_id" value={a.id} />
                      <select name="stato" defaultValue={a.stato} aria-label="Stato">
                        {["proposta", "in_corso", "fatta", "scartata"].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                      <button type="submit">Salva</button>
                    </form>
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
