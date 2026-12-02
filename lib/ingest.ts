// Ingresso dei dati raccolti fuori dal sistema (flusso attuale LinkedIn/Instagram, export manuali).
// Gli item entrano in raw_items e passano dal classificatore come quelli raccolti in automatico.
import type postgres from "postgres";
import { z } from "zod";
import { trovaCompetitor } from "./config.ts";
import { normUrl } from "./util.ts";

const TIPI = ["linkedin_company", "instagram", "news_rss", "job_postings", "reviews", "eventi", "discovery"] as const;

export const SchemaIngest = z.object({
  items: z
    .array(
      z.object({
        tipo_fonte: z.enum(TIPI),
        competitor: z.string().nullish(), // id o nome; null per segnali di tema
        url: z.string().url().nullish(),
        titolo: z.string().min(1).max(1000),
        testo: z.string().max(20000).nullish(),
        data: z.string().nullish(), // ISO 8601
        fonte: z.string().max(200).nullish(), // es. "LinkedIn"
      }),
    )
    .max(1000)
    .default([]),
  follower: z
    .array(
      z.object({
        competitor: z.string().nullish(),
        canale: z.enum(["instagram", "linkedin"]),
        profilo: z.string().min(1),
        settimana: z.string().regex(/^\d{4}-W\d{2}$/),
        follower: z.number().int().nonnegative(),
      }),
    )
    .max(1000)
    .default([]),
});
export type DatiIngest = z.infer<typeof SchemaIngest>;

async function fontePer(sql: postgres.Sql, tipo: string, competitorId: string | null): Promise<string> {
  const [esistente] = await sql`
    select id from sources where tipo = ${tipo} and competitor_id is not distinct from ${competitorId}
    order by attiva desc limit 1`;
  if (esistente) return esistente.id;
  const [nuova] = await sql`
    insert into sources (competitor_id, tipo, url, cron, strumento, attiva)
    values (${competitorId}, ${tipo}, ${`ingest:${tipo}:${competitorId ?? "tema"}`}, 'esterno', 'ingest', false)
    on conflict (tipo, url) do update set tipo = excluded.tipo
    returning id`;
  return nuova.id;
}

export async function ingerisci(sql: postgres.Sql, dati: DatiIngest) {
  let nuovi = 0;
  let duplicati = 0;
  const sconosciuti = new Set<string>();
  for (const it of dati.items) {
    const comp = it.competitor ? trovaCompetitor(it.competitor) : null;
    if (it.competitor && !comp) sconosciuti.add(it.competitor);
    const sourceId = await fontePer(sql, it.tipo_fonte, comp?.id ?? null);
    const d = it.data ? new Date(it.data) : null;
    const r = await sql`
      insert into raw_items (source_id, url, url_norm, titolo, testo, published_at, payload, competitor_query)
      values (${sourceId}, ${it.url ?? null}, ${normUrl(it.url)}, ${it.titolo}, ${it.testo ?? ""},
              ${d && !Number.isNaN(d.getTime()) ? d : null}, ${sql.json({ fonte: it.fonte ?? null, origine: "ingest" })},
              ${comp?.id ?? null})
      on conflict (url_norm) where url_norm is not null do nothing
      returning id`;
    if (r.length) nuovi++;
    else duplicati++;
  }
  let follower = 0;
  for (const f of dati.follower) {
    const comp = f.competitor ? trovaCompetitor(f.competitor) : null;
    await sql`
      insert into social_metrics (competitor_id, canale, profilo, settimana, follower)
      values (${comp?.id ?? null}, ${f.canale}, ${f.profilo}, ${f.settimana}, ${f.follower})
      on conflict (profilo, canale, settimana) do update set follower = excluded.follower, competitor_id = excluded.competitor_id`;
    follower++;
  }
  return { nuovi, duplicati, follower, competitor_sconosciuti: [...sconosciuti] };
}
