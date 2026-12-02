import Link from "next/link";
import { db } from "@/lib/db.ts";
import { dataOraIt, dbPronto, NessunDb } from "../componenti.tsx";

export const dynamic = "force-dynamic";

export default async function Reports() {
  if (!(await dbPronto())) return <NessunDb />;
  const righe = await db()`select settimana, stato, created_at from weekly_reports order by settimana desc limit 104`;
  return (
    <>
      <h1>Report settimanali</h1>
      <p className="sub">
        Generati ogni lunedì mattina dai segnali della settimana precedente. Pattern e azioni si completano a mano.
      </p>
      {righe.length === 0 ? (
        <p className="muto">
          Nessun report ancora: il primo arriva lunedì mattina.
        </p>
      ) : (
        <div className="tab">
          <table>
            <tbody>
              {righe.map((r) => (
                <tr key={r.settimana}>
                  <td>
                    <Link href={`/report/${r.settimana}`}>{r.settimana}</Link>
                  </td>
                  <td>
                    <span className={`badge ${r.stato === "ok" ? "ok" : "importante"}`}>
                      {r.stato === "ok" ? "verificato" : "da revisionare"}
                    </span>
                  </td>
                  <td className="piccolo muto">{dataOraIt(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
