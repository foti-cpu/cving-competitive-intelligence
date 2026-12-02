// Metriche settimanali (docs/03) calcolate dalle viste dello schema.
import type postgres from "postgres";
import { settimanaPrecedente } from "../util.ts";

export interface MetricheSettimana {
  settimana: string;
  sov: Record<string, number>;
  sov_media_4w: Record<string, number>;
  picchi_sov: { competitor: string; quota: number; media_4w: number; variazione: number }[];
  ai_density: Record<string, number>;
  copertura: { competitor_attivi: number; competitor_monitorati: number } | null;
  fonti: Record<string, number>;
  instagram_var_pct: Record<string, number>;
  segnali: { totali: number; pertinenti: number; scartati: number };
}

const SOGLIA_PICCO = 0.5; // alerts.yaml → picco_share_of_voice.variazione_vs_media_4w_min

export async function metricheSettimana(sql: postgres.Sql, settimana: string): Promise<MetricheSettimana> {
  const prec: string[] = [];
  let s = settimana;
  for (let i = 0; i < 4; i++) prec.push((s = settimanaPrecedente(s)));

  const sov = await sql`select competitor_id, quota::float as quota from v_share_of_voice where settimana = ${settimana}`;
  const storico = await sql`
    select competitor_id, sum(quota)::float / 4 as media from v_share_of_voice
    where settimana in ${sql(prec)} group by competitor_id`;
  const ai = await sql`select competitor_id, ai_density::float as v from v_ai_density where settimana = ${settimana}`;
  const [cop] = await sql`select competitor_attivi::int, competitor_monitorati::int from v_copertura where settimana = ${settimana}`;
  const fonti = await sql`select source_type, quota::float as quota from v_fonti where settimana = ${settimana}`;
  const ig = await sql`
    select a.profilo, a.follower, b.follower as prima from social_metrics a
    join social_metrics b on b.profilo = a.profilo and b.canale = a.canale and b.settimana = ${prec[0]}
    where a.canale = 'instagram' and a.settimana = ${settimana} and b.follower > 0`;
  const [cnt] = await sql`
    select count(*)::int as totali, count(*) filter (where pertinente)::int as pertinenti
    from signals where settimana = ${settimana}`;

  const mappa = (righe: postgres.RowList<postgres.Row[]>, k: string, v: string): Record<string, number> =>
    Object.fromEntries(righe.map((r) => [r[k] ?? "tema", Number(r[v])]));
  const sovM = mappa(sov, "competitor_id", "quota");
  const mediaM = mappa(storico, "competitor_id", "media");
  const picchi = Object.entries(sovM)
    .filter(([c, q]) => (mediaM[c] ?? 0) > 0 && (q - mediaM[c]) / mediaM[c] >= SOGLIA_PICCO)
    .map(([c, q]) => ({ competitor: c, quota: q, media_4w: mediaM[c], variazione: (q - mediaM[c]) / mediaM[c] }));

  return {
    settimana,
    sov: sovM,
    sov_media_4w: mediaM,
    picchi_sov: picchi,
    ai_density: mappa(ai, "competitor_id", "v"),
    copertura: cop ? { competitor_attivi: cop.competitor_attivi, competitor_monitorati: cop.competitor_monitorati } : null,
    fonti: mappa(fonti, "source_type", "quota"),
    instagram_var_pct: Object.fromEntries(
      ig.map((r) => [r.profilo, Math.round(((r.follower - r.prima) / r.prima) * 10000) / 100]),
    ),
    segnali: { totali: cnt.totali, pertinenti: cnt.pertinenti, scartati: cnt.totali - cnt.pertinenti },
  };
}
