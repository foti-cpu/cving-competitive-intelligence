import { db, haDb } from "@/lib/db.ts";
import { preparaDb } from "@/lib/seed.ts";

export function NessunDb() {
  return (
    <div className="errore">
      Database non configurato: impostare <code>DATABASE_URL</code> nelle variabili d&apos;ambiente di Vercel (vedi
      docs/08-app-vercel.md).
    </div>
  );
}

/** True se il database è configurato; alla prima richiesta crea le tabelle e carica competitor e fonti. */
export async function dbPronto(): Promise<boolean> {
  if (!haDb()) return false;
  await preparaDb(db());
  return true;
}

export function Percentuale({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <span className="muto">–</span>;
  return <>{(v * 100).toLocaleString("it-IT", { maximumFractionDigits: 0 })}%</>;
}

export function Barra({ v }: { v: number }) {
  return (
    <div className="barra" aria-hidden>
      <span style={{ width: `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%` }} />
    </div>
  );
}

export function BadgeTipo({ tipo }: { tipo: string }) {
  const critici = ["pricing_change", "acquisizione"];
  const importanti = ["release", "partnership", "normativa", "hiring"];
  const cls = critici.includes(tipo) ? "critico" : importanti.includes(tipo) ? "importante" : "";
  return <span className={`badge ${cls}`}>{tipo.replace("_", " ")}</span>;
}

export function dataIt(d: Date | string | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Rome" });
}

export function dataOraIt(d: Date | string | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Rome" });
}
