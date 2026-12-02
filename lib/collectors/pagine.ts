// Collector delle pagine (pricing_page, changelog, help_center_ai, eventi): snapshot in markdown,
// diff con lo snapshot precedente e, se cambia qualcosa, analisi con prompts/riassunto-novita.md.
import { createTwoFilesPatch } from "diff";
import { NodeHtmlMarkdown } from "node-html-markdown";
import type postgres from "postgres";
import { competitors } from "../config.ts";
import { rispettaRobots, scarica } from "../http.ts";
import type { AnalisiDiff, Llm } from "../llm.ts";
import { inserisciSegnale } from "../pipeline/segnali.ts";
import { conRun, fontiAttive, type Fonte } from "../runs.ts";
import { sha256 } from "../util.ts";

export const TIPI_PAGINA = ["pricing_page", "changelog", "help_center_ai", "eventi"] as const;

/** Markdown della pagina: Firecrawl se configurato (contenuto principale pulito), altrimenti HTML → markdown. */
export async function markdownPagina(url: string, tipoFonte = "pricing_page"): Promise<string> {
  const chiave = process.env.FIRECRAWL_API_KEY;
  if (chiave) {
    const endpoint = process.env.FIRECRAWL_API_URL || "https://api.firecrawl.dev/v2/scrape";
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { authorization: `Bearer ${chiave}`, "content-type": "application/json" },
      body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true }),
      signal: AbortSignal.timeout(90000),
    });
    if (!r.ok) throw new Error(`Firecrawl ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const j = (await r.json()) as { data?: { markdown?: string } };
    if (!j.data?.markdown) throw new Error("Firecrawl: risposta senza markdown");
    return j.data.markdown;
  }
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

export function tipoSegnaleDaDiff(a: AnalisiDiff): string | null {
  if (!a.cambio_rilevante || a.tipo === "nessuno") return null;
  return a.tipo === "documentazione" ? "altro" : a.tipo;
}

async function elaboraPagina(sql: postgres.Sql, llm: Llm | null, f: Fonte, runId: number): Promise<number> {
  const md = normalizzaMarkdown(await markdownPagina(f.url, f.tipo));
  if (md.length < 50) throw new Error("Pagina quasi vuota: probabile blocco o contenuto caricato via JavaScript");
  const hash = sha256(md);
  const [prec] = await sql`
    select id, hash, contenuto_md, catturata_at from page_snapshots
    where source_id = ${f.id} order by catturata_at desc limit 1`;
  if (prec?.hash === hash) return 0;

  const diff = prec ? createTwoFilesPatch("precedente", "attuale", prec.contenuto_md, md, "", "", { context: 2 }) : null;
  const [snap] = await sql`
    insert into page_snapshots (source_id, contenuto_md, hash, diff_md) values (${f.id}, ${md}, ${hash}, ${diff})
    on conflict (source_id, hash) do update set catturata_at = now()
    returning id::int as id, catturata_at`;
  if (!prec || !diff || !llm) return 1; // primo snapshot: è la base per i confronti successivi

  const comp = competitors.find((c) => c.id === f.competitor_id);
  const analisi = await llm.analizzaDiff({
    competitor: comp?.nome ?? "n.d.",
    tipo_fonte: f.tipo,
    url: f.url,
    data_precedente: new Date(prec.catturata_at).toISOString().slice(0, 10),
    data_attuale: new Date(snap.catturata_at).toISOString().slice(0, 10),
    diff_md: diff,
  });
  await sql`update page_snapshots set analisi = ${sql.json(analisi as never)} where id = ${snap.id}`;

  const tipo = tipoSegnaleDaDiff(analisi);
  if (tipo) {
    const [raw] = await sql`
      insert into raw_items (source_id, run_id, url, titolo, testo, payload, competitor_query, stato)
      values (${f.id}, ${runId}, ${f.url}, ${analisi.titolo}, ${diff}, ${sql.json({ snapshot_id: snap.id })},
              ${f.competitor_id}, 'classificato')
      returning id::int as id`;
    await inserisciSegnale(sql, {
      raw_item_id: raw.id,
      competitor_id: f.competitor_id,
      soggetto: comp?.nome ?? null,
      sezione: "Competitor",
      tema: null,
      tipo,
      area: analisi.cambiamenti.find((c) => c.area)?.area ?? null,
      pertinente: true,
      rilevanza: analisi.rilevanza,
      confidenza: analisi.confidenza,
      sentiment: "neutro",
      titolo: analisi.titolo,
      riassunto: analisi.riassunto,
      impatto_cving: analisi.impatto_cving,
      paese: null,
      lingua_richiesta: null,
      fonte: new URL(f.url).hostname,
      source_type: f.tipo,
      // Il link include l'id dello snapshot: due cambi della stessa pagina sono segnali distinti.
      link: `${f.url}#snapshot-${snap.id}`,
      data_evento: new Date(snap.catturata_at),
    });
  }
  return 1;
}

export async function raccogliPagine(
  sql: postgres.Sql,
  llm: Llm | null,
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
    const r = await conRun(sql, f, (runId) => elaboraPagina(sql, llm, f, runId));
    eseguite++;
    cambiate += r.items;
    if (r.errore) errori.push(`${f.url}: ${r.errore}`);
  }
  return { fonti: eseguite, cambiate, errori };
}
