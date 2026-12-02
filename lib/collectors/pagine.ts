// Collector delle pagine (pricing_page, changelog, help_center_ai, eventi): snapshot in markdown,
// diff con lo snapshot precedente e, se cambia qualcosa, un segnale con le righe cambiate.
// Nessun servizio a consumo: le pagine si scaricano direttamente e il diff si legge con regole fisse.
import { createTwoFilesPatch } from "diff";
import { NodeHtmlMarkdown } from "node-html-markdown";
import type postgres from "postgres";
import { competitors } from "../config.ts";
import { rispettaRobots, scarica } from "../http.ts";
import { inserisciSegnale } from "../pipeline/segnali.ts";
import { conRun, fontiAttive, type Fonte } from "../runs.ts";
import { sha256 } from "../util.ts";

export const TIPI_PAGINA = ["pricing_page", "changelog", "help_center_ai", "eventi"] as const;

/** Markdown della pagina: HTML scaricato e convertito, senza script, stili, menu e piè di pagina. */
export async function markdownPagina(url: string, tipoFonte = "pricing_page"): Promise<string> {
  const html = await scarica(url, { rispettaRobots: rispettaRobots(tipoFonte) });
  const pulito = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<(nav|footer|header|noscript|svg)[\s\S]*?<\/\1>/gi, "");
  return NodeHtmlMarkdown.translate(pulito);
}

/** Toglie il rumore che cambia a ogni visita (righe vuote multiple, spazi, anni di copyright). */
export function normalizzaMarkdown(md: string): string {
  return md
    .split("\n")
    .map((r) => r.trimEnd())
    .filter((r) => !/^\s*(©|copyright)\s/i.test(r))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const PREZZO = /(€\s?\d[\d.,]*|\d[\d.,]*\s?(€|eur\b|euro\b))/i;

export interface AnalisiDiff {
  righe_aggiunte: string[];
  righe_rimosse: string[];
  prezzi_prima: string[];
  prezzi_dopo: string[];
}

/** Righe aggiunte e rimosse (senza le intestazioni del diff) e prezzi trovati in quelle righe. */
export function analizzaDiff(diff: string): AnalisiDiff {
  const righe = diff.split("\n");
  const utile = (r: string) => r.slice(1).replace(/[#*_>|`\-\s]+/g, " ").trim().length > 2;
  const aggiunte = righe.filter((r) => r.startsWith("+") && !r.startsWith("+++") && utile(r)).map((r) => r.slice(1).trim());
  const rimosse = righe.filter((r) => r.startsWith("-") && !r.startsWith("---") && utile(r)).map((r) => r.slice(1).trim());
  const prezzi = (rr: string[]) => [...new Set(rr.flatMap((r) => [...r.matchAll(new RegExp(PREZZO, "gi"))].map((m) => m[0].trim())))];
  return { righe_aggiunte: aggiunte, righe_rimosse: rimosse, prezzi_prima: prezzi(rimosse), prezzi_dopo: prezzi(aggiunte) };
}

const ETICHETTA: Record<string, string> = {
  pricing_page: "prezzi",
  changelog: "novità di prodotto",
  help_center_ai: "documentazione AI",
  eventi: "eventi",
};

/** Tipo, rilevanza e confidenza del segnale nato da una pagina cambiata (null = cambio irrilevante). */
export function segnaleDaDiff(tipoFonte: string, a: AnalisiDiff): { tipo: string; area: string | null; rilevanza: number; confidenza: number } | null {
  if (!a.righe_aggiunte.length && !a.righe_rimosse.length) return null;
  const prezziCambiati = a.prezzi_prima.join("|") !== a.prezzi_dopo.join("|");
  switch (tipoFonte) {
    case "pricing_page":
      return prezziCambiati
        ? { tipo: "pricing_change", area: null, rilevanza: 0.9, confidenza: 0.8 }
        : { tipo: "altro", area: null, rilevanza: 0.5, confidenza: 0.6 }; // testo della pagina prezzi cambiato, prezzi invariati
    case "changelog":
      return a.righe_aggiunte.length ? { tipo: "release", area: null, rilevanza: 0.7, confidenza: 0.7 } : null;
    case "help_center_ai":
      return { tipo: "release", area: "AI features", rilevanza: 0.6, confidenza: 0.6 };
    case "eventi":
      return a.righe_aggiunte.length ? { tipo: "evento", area: null, rilevanza: 0.5, confidenza: 0.6 } : null;
    default:
      return null;
  }
}

async function elaboraPagina(sql: postgres.Sql, f: Fonte, runId: number): Promise<number> {
  const md = normalizzaMarkdown(await markdownPagina(f.url, f.tipo));
  if (md.length < 50) throw new Error("Pagina quasi vuota: probabile blocco o contenuto caricato via JavaScript");
  const hash = sha256(md);
  const [prec] = await sql`
    select id, hash, contenuto_md, catturata_at from page_snapshots
    where source_id = ${f.id} order by catturata_at desc limit 1`;
  if (prec?.hash === hash) return 0;

  const diff = prec ? createTwoFilesPatch("precedente", "attuale", prec.contenuto_md, md, "", "", { context: 2 }) : null;
  const analisi = diff ? analizzaDiff(diff) : null;
  const [snap] = await sql`
    insert into page_snapshots (source_id, contenuto_md, hash, diff_md, analisi)
    values (${f.id}, ${md}, ${hash}, ${diff}, ${analisi ? sql.json(analisi as never) : null})
    on conflict (source_id, hash) do update set catturata_at = now()
    returning id::int as id, catturata_at`;
  if (!prec || !diff || !analisi) return 1; // primo snapshot: è la base per i confronti successivi

  const s = segnaleDaDiff(f.tipo, analisi);
  if (!s) return 1;
  const comp = competitors.find((c) => c.id === f.competitor_id);
  const nome = comp?.nome ?? "Competitor";
  const titolo =
    s.tipo === "pricing_change"
      ? `${nome}: prezzi cambiati (${analisi.prezzi_prima.join(", ") || "–"} → ${analisi.prezzi_dopo.join(", ") || "–"})`
      : `${nome}: aggiornata la pagina ${ETICHETTA[f.tipo] ?? f.tipo}`;
  const riassunto = [
    analisi.righe_aggiunte.length ? `Aggiunto: ${analisi.righe_aggiunte.slice(0, 3).join(" · ")}` : null,
    analisi.righe_rimosse.length ? `Rimosso: ${analisi.righe_rimosse.slice(0, 3).join(" · ")}` : null,
  ]
    .filter(Boolean)
    .join(" — ")
    .slice(0, 500);

  const [raw] = await sql`
    insert into raw_items (source_id, run_id, url, titolo, testo, payload, competitor_query, stato)
    values (${f.id}, ${runId}, ${f.url}, ${titolo}, ${diff}, ${sql.json({ snapshot_id: snap.id })},
            ${f.competitor_id}, 'classificato')
    returning id::int as id`;
  await inserisciSegnale(sql, {
    raw_item_id: raw.id,
    competitor_id: f.competitor_id,
    soggetto: comp?.nome ?? null,
    sezione: "Competitor",
    tema: null,
    tipo: s.tipo,
    area: s.area,
    pertinente: true,
    rilevanza: s.rilevanza,
    confidenza: s.confidenza,
    sentiment: "neutro",
    titolo,
    riassunto,
    impatto_cving: null,
    paese: null,
    lingua_richiesta: null,
    fonte: new URL(f.url).hostname,
    source_type: f.tipo,
    // Il link include l'id dello snapshot: due cambi della stessa pagina sono segnali distinti.
    link: `${f.url}#snapshot-${snap.id}`,
    data_evento: new Date(snap.catturata_at),
  });
  return 1;
}

export async function raccogliPagine(
  sql: postgres.Sql,
  opz: { tipi?: readonly string[]; scadenza: number },
): Promise<{ fonti: number; cambiate: number; errori: string[] }> {
  const fonti = await fontiAttive(sql, [...(opz.tipi ?? TIPI_PAGINA)]);
  let cambiate = 0;
  let eseguite = 0;
  const errori: string[] = [];
  for (const f of fonti) {
    if (Date.now() > opz.scadenza) {
      errori.push(`Tempo esaurito: ${fonti.length - eseguite} pagine rinviate al prossimo giro`);
      break;
    }
    const r = await conRun(sql, f, (runId) => elaboraPagina(sql, f, runId));
    eseguite++;
    cambiate += r.items;
    if (r.errore) errori.push(`${f.url}: ${r.errore}`);
  }
  return { fonti: eseguite, cambiate, errori };
}
