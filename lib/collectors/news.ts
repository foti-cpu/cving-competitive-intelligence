// Collector Google News RSS (fonti news_rss e discovery): scarica i feed, scarta gli articoli
// vecchi e salva i nuovi in raw_items. La deduplica per URL avviene nell'indice unico su url_norm.
import { XMLParser } from "fast-xml-parser";
import type postgres from "postgres";
import { rispettaRobots, scarica } from "../http.ts";
import { conRun, fontiAttive } from "../runs.ts";
import { normUrl } from "../util.ts";

const EDIZIONI: Record<string, string> = {
  it: "hl=it&gl=IT&ceid=IT:it",
  en: "hl=en&gl=US&ceid=US:en",
};

export function urlGoogleNews(query: string, lingua: string): string {
  const ed = EDIZIONI[lingua] ?? EDIZIONI.it;
  return `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&${ed}`;
}

export interface ItemRss {
  titolo: string;
  link: string;
  pubblicato: Date | null;
  fonte: string | null;
  testo: string;
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", textNodeName: "#text" });

function testoDi(x: unknown): string {
  if (x == null) return "";
  if (typeof x === "string" || typeof x === "number") return String(x);
  if (typeof x === "object" && "#text" in (x as Record<string, unknown>)) return String((x as Record<string, unknown>)["#text"]);
  return "";
}

export function senzaHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseRss(xml: string): ItemRss[] {
  const doc = parser.parse(xml);
  const grezzi = doc?.rss?.channel?.item ?? [];
  const items = Array.isArray(grezzi) ? grezzi : [grezzi];
  return items
    .map((it: Record<string, unknown>) => {
      const fonte = testoDi(it.source) || null;
      let titolo = senzaHtml(testoDi(it.title));
      // Google News aggiunge " - Testata" in coda al titolo.
      if (fonte && titolo.endsWith(` - ${fonte}`)) titolo = titolo.slice(0, -(fonte.length + 3));
      const data = testoDi(it.pubDate);
      const d = data ? new Date(data) : null;
      return {
        titolo,
        link: testoDi(it.link).trim(),
        pubblicato: d && !Number.isNaN(d.getTime()) ? d : null,
        fonte,
        testo: senzaHtml(testoDi(it.description)),
      };
    })
    .filter((x: ItemRss) => x.link && x.titolo);
}

const GIORNI_MAX = Number(process.env.NEWS_GIORNI_MAX ?? 14);

export async function salvaItems(
  sql: postgres.Sql,
  p: { sourceId: string; runId: number; competitorQuery: string | null; items: ItemRss[] },
): Promise<number> {
  const limite = Date.now() - GIORNI_MAX * 86400000;
  let nuovi = 0;
  for (const it of p.items) {
    if (it.pubblicato && it.pubblicato.getTime() < limite) continue;
    const r = await sql`
      insert into raw_items (source_id, run_id, url, url_norm, titolo, testo, published_at, payload, competitor_query)
      values (${p.sourceId}, ${p.runId}, ${it.link}, ${normUrl(it.link)}, ${it.titolo}, ${it.testo},
              ${it.pubblicato}, ${sql.json({ fonte: it.fonte })}, ${p.competitorQuery})
      on conflict (url_norm) where url_norm is not null do nothing
      returning id`;
    nuovi += r.length;
  }
  return nuovi;
}

export async function raccogliNews(
  sql: postgres.Sql,
  opz: { tipi: ("news_rss" | "discovery")[]; scadenza: number },
): Promise<{ fonti: number; nuovi: number; errori: string[] }> {
  const fonti = await fontiAttive(sql, opz.tipi);
  let nuovi = 0;
  const errori: string[] = [];
  let eseguite = 0;
  for (const f of fonti) {
    if (Date.now() > opz.scadenza) {
      errori.push(`Tempo esaurito: ${fonti.length - eseguite} fonti rinviate al prossimo giro`);
      break;
    }
    const r = await conRun(sql, f, async (runId) => {
      const xml = await scarica(f.url, {
        accept: "application/rss+xml,application/xml;q=0.9,*/*;q=0.5",
        rispettaRobots: rispettaRobots(f.tipo),
      });
      return salvaItems(sql, { sourceId: f.id, runId, competitorQuery: f.competitor_id, items: parseRss(xml) });
    });
    eseguite++;
    nuovi += r.items;
    if (r.errore) errori.push(`${f.url}: ${r.errore}`);
  }
  return { fonti: eseguite, nuovi, errori };
}
