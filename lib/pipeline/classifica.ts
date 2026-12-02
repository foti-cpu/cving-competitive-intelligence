// Classifica gli item grezzi in coda (raw_items.stato = 'da_classificare') con le regole di lib/pipeline/regole.ts.
import type postgres from "postgres";
import { config } from "../config.ts";
import { classificaConRegole } from "./regole.ts";
import { inserisciSegnale } from "./segnali.ts";

interface ItemInCoda {
  id: number;
  url: string | null;
  titolo: string | null;
  testo: string | null;
  published_at: Date | null;
  ingested_at: Date;
  payload: { fonte?: string | null } | null;
  competitor_query: string | null;
  tipo_fonte: string;
}

/** Soglia di pertinenza per tipo di fonte (sources.yaml → filtro_pertinenza_min). */
function sogliaPertinenza(tipoFonte: string): number {
  const v = config.sources.fonti[tipoFonte]?.filtro_pertinenza_min;
  return typeof v === "number" ? v : 0;
}

export async function classificaCoda(
  sql: postgres.Sql,
  opz: { scadenza: number; limite?: number },
): Promise<{ classificati: number; pertinenti: number; errori: number; inCoda: number }> {
  const coda = await sql<ItemInCoda[]>`
    select r.id::int as id, r.url, r.titolo, r.testo, r.published_at, r.ingested_at, r.payload,
           r.competitor_query, s.tipo as tipo_fonte
    from raw_items r join sources s on s.id = r.source_id
    where r.stato = 'da_classificare'
    order by r.id
    limit ${opz.limite ?? 2000}`;

  let classificati = 0;
  let pertinenti = 0;
  let errori = 0;

  for (const it of coda) {
    if (Date.now() > opz.scadenza) break;
    try {
      const c = classificaConRegole({
        titolo: it.titolo ?? "",
        testo: it.testo ?? "",
        tipoFonte: it.tipo_fonte,
        competitorQuery: it.competitor_query,
      });
      const soglia = sogliaPertinenza(it.tipo_fonte);
      const sottoSoglia = c.pertinente && c.rilevanza < soglia;
      const pertinente = c.pertinente && !sottoSoglia;
      const motivo = !c.pertinente
        ? c.motivo_non_pertinente
        : sottoSoglia
          ? `rilevanza ${c.rilevanza} sotto la soglia ${soglia} della fonte ${it.tipo_fonte}`
          : null;

      await inserisciSegnale(sql, {
        raw_item_id: it.id,
        competitor_id: c.competitor,
        soggetto: c.soggetto,
        sezione: c.sezione,
        tema: c.tema,
        tipo: c.tipo,
        area: c.area,
        pertinente,
        rilevanza: c.rilevanza,
        confidenza: c.confidenza,
        sentiment: c.sentiment,
        titolo: it.titolo ?? "(senza titolo)",
        riassunto: c.riassunto,
        impatto_cving: c.impatto_cving,
        paese: c.paese,
        lingua_richiesta: c.lingua_richiesta,
        fonte: it.payload?.fonte ?? null,
        source_type: it.tipo_fonte,
        link: it.url,
        data_evento: it.published_at ?? it.ingested_at,
      });
      await sql`update raw_items set stato = ${pertinente ? "classificato" : "scartato"}, motivo_scarto = ${motivo},
                tentativi = tentativi + 1, errore = null where id = ${it.id}`;
      classificati++;
      if (pertinente) pertinenti++;
    } catch (e) {
      errori++;
      const msg = e instanceof Error ? e.message : String(e);
      await sql`update raw_items set tentativi = tentativi + 1, errore = ${msg.slice(0, 2000)}, stato = 'errore' where id = ${it.id}`;
    }
  }

  const [{ n }] = await sql`select count(*)::int as n from raw_items where stato = 'da_classificare'`;
  return { classificati, pertinenti, errori, inCoda: n };
}
