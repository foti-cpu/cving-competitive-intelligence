import { headers } from "next/headers";
import { haDb } from "@/lib/db.ts";

export function NessunDb() {
  return (
    <div className="errore">
      Database non configurato: impostare <code>DATABASE_URL</code> e lanciare <code>npm run db:setup</code> (vedi
      docs/08-app-vercel.md).
    </div>
  );
}

export function dbPronto(): boolean {
  return haDb();
}

export async function utenteCorrente(): Promise<string> {
  return (await headers()).get("x-utente") ?? "anonimo";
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
