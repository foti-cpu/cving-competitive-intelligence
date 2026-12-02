import type postgres from "postgres";
import { chiaveSegnale, normUrl, settimanaIso, dataIso } from "../util.ts";
import { gestisciAlertCritico, SELECT_SEGNALE_COMPLETO, type SegnaleCompleto } from "./alerts.ts";

export interface NuovoSegnale {
  raw_item_id: number | null;
  competitor_id: string | null;
  soggetto: string | null;
  sezione: "Competitor" | "Tema" | "Discovery";
  tema: string | null;
  tipo: string;
  area: string | null;
  pertinente: boolean;
  rilevanza: number;
  confidenza: number;
  sentiment: string | null;
  titolo: string;
  riassunto: string | null;
  impatto_cving: string | null;
  paese: string | null;
  lingua_richiesta: string | null;
  fonte: string | null;
  source_type: string;
  link: string | null;
  data_evento: Date | null;
}

/**
 * Inserisce il segnale (deduplica sulla chiave) e, se pertinente, valuta subito gli alert critici.
 * Restituisce l'id, o null se un segnale con la stessa chiave esisteva già.
 */
export async function inserisciSegnale(sql: postgres.Sql, s: NuovoSegnale): Promise<number | null> {
  const chiave = chiaveSegnale({ soggetto: s.competitor_id ?? s.soggetto, urlNorm: normUrl(s.link), titolo: s.titolo });
  const settimana = settimanaIso(s.data_evento ?? new Date());
  const r = await sql`
    insert into signals (raw_item_id, competitor_id, soggetto, settimana, sezione, tema, tipo, area, pertinente,
      rilevanza, confidenza, sentiment, titolo, riassunto, impatto_cving, paese, lingua_richiesta, fonte,
      source_type, link, data_evento, chiave)
    values (${s.raw_item_id}, ${s.competitor_id}, ${s.soggetto}, ${settimana}, ${s.sezione}, ${s.tema}, ${s.tipo},
      ${s.area}, ${s.pertinente}, ${s.rilevanza}, ${s.confidenza}, ${s.sentiment}, ${s.titolo}, ${s.riassunto},
      ${s.impatto_cving}, ${s.paese}, ${s.lingua_richiesta}, ${s.fonte}, ${s.source_type}, ${s.link},
      ${dataIso(s.data_evento)}, ${chiave})
    on conflict (chiave) do nothing
    returning id::int as id`;
  if (!r.length) return null;
  const id = r[0].id as number;
  if (s.pertinente) {
    const [completo] = await sql.unsafe<SegnaleCompleto[]>(
      `select ${SELECT_SEGNALE_COMPLETO} from signals s left join competitors c on c.id = s.competitor_id where s.id = $1`,
      [id],
    );
    try {
      await gestisciAlertCritico(sql, completo);
    } catch (e) {
      // Un errore di Slack non deve perdere il segnale: resta visibile in dashboard.
      console.error(`Alert non inviato per il segnale ${id}:`, e);
    }
  }
  return id;
}
