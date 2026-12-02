// Crea lo schema (se manca) e allinea competitors e sources a config/*.yaml.
// È idempotente: si può rilanciare dopo ogni modifica alla configurazione.
import type postgres from "postgres";
import { competitors, config, type ConfigFonte } from "./config.ts";
import { urlGoogleNews } from "./collectors/news.ts";

export interface FonteDaRegistrare {
  competitor_id: string | null;
  tipo: string;
  url: string;
  cron: string;
  strumento: string;
  attiva: boolean;
}

/** Tutte le fonti derivate da competitors.yaml e sources.yaml. */
export function fontiDaConfig(): FonteDaRegistrare[] {
  const f = config.sources.fonti;
  const daVerificare = new Set(config.urlDaVerificare);
  const out: FonteDaRegistrare[] = [];
  const aggiungi = (competitor_id: string | null, tipo: string, url: string | null | undefined, attivaDefault = true) => {
    if (!url) return;
    const cfg: ConfigFonte | undefined = f[tipo];
    if (!cfg) throw new Error(`Tipo di fonte ${tipo} assente in config/sources.yaml`);
    out.push({
      competitor_id,
      tipo,
      url,
      cron: cfg.cron,
      strumento: cfg.strumento,
      attiva: attivaDefault && !daVerificare.has(url),
    });
  };

  const lingue = (f.news_rss?.lingue as string[] | undefined) ?? ["it"];
  const q = f.news_rss?.query as { competitor?: string; temi?: string[] } | undefined;

  for (const c of competitors) {
    if (c.stato === "escluso") continue;
    aggiungi(c.id, "pricing_page", c.prezzi);
    for (const u of c.changelog ?? []) aggiungi(c.id, "changelog", u);
    aggiungi(c.id, "help_center_ai", c.help_ai);
    aggiungi(c.id, "eventi", c.eventi);
    aggiungi(c.id, "job_postings", c.carriere);
    // LinkedIn e Instagram: nessuno scraping (docs/04, Note legali). I dati arrivano dal flusso
    // attuale tramite /api/ingest; la fonte resta registrata per i log e le metriche.
    aggiungi(c.id, "linkedin_company", c.linkedin, false);
    aggiungi(c.id, "instagram", c.instagram ? `https://www.instagram.com/${c.instagram}/` : null, false);
    if (q?.competitor) {
      const query = q.competitor.replace("{nome}", c.nome.replace(/\s*\(.*\)\s*/, " ").trim());
      for (const l of lingue) aggiungi(c.id, "news_rss", urlGoogleNews(query, l));
    }
  }
  for (const tema of q?.temi ?? []) for (const l of lingue) aggiungi(null, "news_rss", urlGoogleNews(tema, l));
  for (const feed of (f.news_rss?.feed_diretti as string[] | undefined) ?? []) aggiungi(null, "news_rss", feed);
  for (const query of (f.discovery?.query as string[] | undefined) ?? []) aggiungi(null, "discovery", urlGoogleNews(query, "it"));
  return out;
}

export async function applicaSchema(sql: postgres.Sql, schemaSql: string): Promise<boolean> {
  const [{ esiste }] = await sql`select to_regclass('public.competitors') is not null as esiste`;
  if (esiste) return false;
  await sql.unsafe(schemaSql).simple();
  return true;
}

let preparato: Promise<void> | null = null;

/**
 * Crea lo schema se manca e allinea competitor e fonti alla configurazione, una volta per processo.
 * Così su Vercel basta impostare DATABASE_URL: le tabelle nascono alla prima richiesta.
 */
export function preparaDb(sql: postgres.Sql): Promise<void> {
  preparato ??= (async () => {
    await applicaSchema(sql, config.schemaSql);
    await seed(sql);
  })().catch((e) => {
    preparato = null; // al prossimo tentativo riprova
    throw e;
  });
  return preparato;
}

export async function seed(sql: postgres.Sql): Promise<{ competitor: number; fonti: number; disattivate: number }> {
  for (const c of competitors) {
    await sql`
      insert into competitors (id, nome, tipo, paese, stato, sito)
      values (${c.id}, ${c.nome}, ${c.tipo}, ${c.paese ?? null}, ${c.stato}, ${c.sito ?? null})
      on conflict (id) do update set nome = excluded.nome, tipo = excluded.tipo, paese = excluded.paese,
        stato = excluded.stato, sito = excluded.sito`;
  }
  const fonti = fontiDaConfig();
  for (const s of fonti) {
    // Non riattiva una fonte spenta a mano: aggiorna solo cron/strumento/competitor.
    await sql`
      insert into sources (competitor_id, tipo, url, cron, strumento, attiva)
      values (${s.competitor_id}, ${s.tipo}, ${s.url}, ${s.cron}, ${s.strumento}, ${s.attiva})
      on conflict (tipo, url) do update set competitor_id = excluded.competitor_id, cron = excluded.cron,
        strumento = excluded.strumento, attiva = sources.attiva and excluded.attiva`;
  }
  return { competitor: competitors.length, fonti: fonti.length, disattivate: fonti.filter((f) => !f.attiva).length };
}
