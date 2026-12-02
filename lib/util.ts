import { createHash } from "node:crypto";

const PARAMETRI_TRACCIAMENTO = /^(utm_[a-z]+|fbclid|gclid|mc_cid|mc_eid|igshid|si|ref|ref_src|trk|trackingId|oc)$/i;

/** URL senza parametri di tracciamento, frammento e slash finale: chiave di deduplica. */
export function normUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    u.hash = "";
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    for (const k of [...u.searchParams.keys()]) if (PARAMETRI_TRACCIAMENTO.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    if (u.pathname.length > 1 && u.pathname.endsWith("/")) u.pathname = u.pathname.replace(/\/+$/, "");
    return u.toString();
  } catch {
    return null;
  }
}

/** Settimana ISO 8601 nel formato dello Storico: 'YYYY-Www'. */
export function settimanaIso(data: Date): string {
  const d = new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()));
  const giorno = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - giorno);
  const inizioAnno = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const n = Math.ceil(((d.getTime() - inizioAnno.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(n).padStart(2, "0")}`;
}

/** Lunedì e domenica (UTC) di una settimana 'YYYY-Www'. */
export function intervalloSettimana(settimana: string): { inizio: Date; fine: Date } {
  const m = settimana.match(/^(\d{4})-W(\d{2})$/);
  if (!m) throw new Error(`Settimana non valida: ${settimana}`);
  const anno = Number(m[1]);
  const sett = Number(m[2]);
  const quattroGennaio = new Date(Date.UTC(anno, 0, 4));
  const lunediSett1 = new Date(quattroGennaio);
  lunediSett1.setUTCDate(quattroGennaio.getUTCDate() - ((quattroGennaio.getUTCDay() || 7) - 1));
  const inizio = new Date(lunediSett1);
  inizio.setUTCDate(lunediSett1.getUTCDate() + (sett - 1) * 7);
  const fine = new Date(inizio);
  fine.setUTCDate(inizio.getUTCDate() + 6);
  return { inizio, fine };
}

export function settimanaPrecedente(settimana: string): string {
  const { inizio } = intervalloSettimana(settimana);
  inizio.setUTCDate(inizio.getUTCDate() - 7);
  return settimanaIso(inizio);
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

/** Chiave di deduplica dei segnali, stabile tra esecuzioni (colonna Chiave dello Storico). */
export function chiaveSegnale(p: { soggetto: string | null; urlNorm: string | null; titolo: string }): string {
  const base = `${p.soggetto ?? "tema"}|${p.urlNorm ?? p.titolo.toLowerCase().replace(/\s+/g, " ").trim()}`;
  return sha256(base).slice(0, 16);
}

export function dataIso(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

/** Data in formato italiano corto (27/11), come nelle citazioni del report. */
export function dataBreve(d: Date | string | null | undefined): string {
  if (!d) return "";
  const x = typeof d === "string" ? new Date(d) : d;
  return `${String(x.getUTCDate()).padStart(2, "0")}/${String(x.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Esegue fn sugli elementi con al massimo `n` in parallelo, fermandosi alla scadenza. */
export async function inParallelo<T>(
  elementi: T[],
  n: number,
  fn: (x: T) => Promise<void>,
  scadenza?: number,
): Promise<{ eseguiti: number; saltati: number }> {
  let i = 0;
  let eseguiti = 0;
  const worker = async () => {
    while (i < elementi.length) {
      if (scadenza && Date.now() > scadenza) return;
      const x = elementi[i++];
      await fn(x);
      eseguiti++;
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, elementi.length) }, worker));
  return { eseguiti, saltati: elementi.length - eseguiti };
}

export function num(x: unknown): number | null {
  if (x === null || x === undefined || x === "") return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}
