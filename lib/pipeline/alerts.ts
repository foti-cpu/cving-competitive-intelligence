// Regole di alert da config/alerts.yaml, valutate in ordine: la prima che corrisponde decide il livello.
import type postgres from "postgres";
import { config, punteggiCving, type CondizioneAlert, type RegolaAlert } from "../config.ts";
import { inviaSlack, menzioneOwner } from "../slack.ts";

export interface SegnaleValutabile {
  id?: number;
  competitor_id: string | null;
  sezione: string;
  tipo: string;
  tema: string | null;
  area: string | null;
  paese: string | null;
  lingua_richiesta: string | null;
  pertinente: boolean;
  rilevanza: number | null;
  confidenza: number | null;
}

export type Esito =
  | { livello: "nessuno"; motivo: string }
  | { livello: "revisione"; motivo: string }
  | { livello: RegolaAlert["livello"]; regola: string };

const ugualeCi = (a: string | null | undefined, b: string) => (a ?? "").toLowerCase() === b.toLowerCase();

const CHIAVI_NOTE = new Set(["tipo", "paese", "lingua_richiesta", "area", "tema", "tema_regex", "rilevanza_min", "area_punteggio_cving_max", "metrica"]);

function soddisfa(s: SegnaleValutabile, c: CondizioneAlert, punteggi: Record<string, number | null>): boolean {
  // Le regole su metriche (sov, review_trend) si valutano nel job settimanale, non sul singolo segnale.
  if (c.metrica) return false;
  // Una condizione che il motore non conosce non deve allargare la regola: la regola non scatta.
  const ignote = Object.keys(c).filter((k) => !CHIAVI_NOTE.has(k));
  if (ignote.length) {
    console.warn(`alerts.yaml: condizioni non supportate (${ignote.join(", ")}): regola ignorata`);
    return false;
  }
  if (typeof c.tema === "string" && !ugualeCi(s.tema, c.tema)) return false;
  if (c.tipo && s.tipo !== c.tipo) return false;
  if (c.paese && !ugualeCi(s.paese, c.paese)) return false;
  if (c.lingua_richiesta && !ugualeCi(s.lingua_richiesta, c.lingua_richiesta)) return false;
  if (typeof c.area === "string" && s.area !== c.area) return false;
  if (typeof c.tema_regex === "string" && !new RegExp(c.tema_regex).test(s.tema ?? "")) return false;
  if (c.rilevanza_min !== undefined && (s.rilevanza ?? 0) < c.rilevanza_min) return false;
  if (c.area_punteggio_cving_max !== undefined) {
    // Senza punteggio CVing per l'area (riga CVing della matrice ancora vuota) la regola non scatta.
    const p = s.area ? punteggi[s.area] : null;
    if (p === null || p === undefined || p > c.area_punteggio_cving_max) return false;
  }
  return true;
}

export function valuta(
  s: SegnaleValutabile,
  regole: RegolaAlert[] = config.alerts.regole,
  punteggi: Record<string, number | null> = punteggiCving(),
): Esito {
  const ar = config.alerts.anti_rumore;
  if (!s.pertinente) return { livello: "nessuno", motivo: "non pertinente" };
  if ((s.rilevanza ?? 0) < ar.rilevanza_min) return { livello: "nessuno", motivo: "rilevanza sotto soglia" };
  if ((s.confidenza ?? 0) < ar.confidenza_min) return { livello: "revisione", motivo: "confidenza sotto soglia: revisione manuale" };
  for (const r of regole) {
    if (soddisfa(s, r.quando, punteggi) || (r.oppure && soddisfa(s, r.oppure, punteggi))) {
      return { livello: r.livello, regola: r.nome };
    }
  }
  return { livello: "nessuno", motivo: "nessuna regola" };
}

/** True se per competitor+tipo è già partito un alert nelle ultime 24 ore (anti-rumore). */
async function giaAvvisato(sql: postgres.Sql, s: SegnaleValutabile): Promise<boolean> {
  const max = config.alerts.anti_rumore.max_alert_per_competitor_tipo_24h;
  const [{ n }] = await sql`
    select count(*)::int as n from alerts a join signals x on x.id = a.signal_id
    where a.sent_at > now() - interval '24 hours'
      and x.tipo = ${s.tipo} and x.competitor_id is not distinct from ${s.competitor_id}`;
  return n >= max;
}

export interface SegnaleCompleto extends SegnaleValutabile {
  id: number;
  titolo: string;
  riassunto: string | null;
  impatto_cving: string | null;
  link: string | null;
  fonte: string | null;
  nome_competitor: string | null;
}

export function testoAlert(s: SegnaleCompleto, regola: string, appUrl?: string): string {
  const chi = s.nome_competitor ?? s.tema ?? "Tema";
  const righe = [
    `*${chi}* · ${s.tipo}${s.area ? ` · ${s.area}` : ""} — ${s.titolo}`,
    s.riassunto ? `_Riassunto automatico:_ ${s.riassunto}` : null,
    s.impatto_cving ? `*Impatto CVing:* ${s.impatto_cving}` : null,
    [s.link ? `<${s.link}|Fonte${s.fonte ? `: ${s.fonte}` : ""}>` : null, appUrl ? `<${appUrl}/segnali/${s.id}|Pertinente? Prendo in carico>` : null]
      .filter(Boolean)
      .join(" · "),
    `Regola: ${regola}`,
  ];
  return righe.filter(Boolean).join("\n");
}

/** Invia subito gli alert critici. Gli importanti partono col digest delle 17:00 (job "digest"). */
export async function gestisciAlertCritico(sql: postgres.Sql, s: SegnaleCompleto): Promise<string | null> {
  const e = valuta(s);
  if (e.livello !== "critico") return null;
  if (await giaAvvisato(sql, s)) return "saltato (limite 24h)";
  const owner = menzioneOwner(s.tipo);
  const testo = `:rotating_light: *Alert critico*${owner ? ` ${owner}` : ""}\n${testoAlert(s, e.regola, process.env.APP_URL)}`;
  const canale = await inviaSlack(testo);
  await sql`insert into alerts (signal_id, regola, livello, canale) values (${s.id}, ${e.regola}, 'critico', ${canale})`;
  return e.regola;
}

export const SELECT_SEGNALE_COMPLETO = `
  s.id::int as id, s.competitor_id, s.sezione, s.tipo, s.tema, s.area, s.paese, s.lingua_richiesta, s.pertinente,
  s.rilevanza::float as rilevanza, s.confidenza::float as confidenza, s.titolo, s.riassunto, s.impatto_cving,
  s.link, s.fonte, c.nome as nome_competitor`;

/** Digest giornaliero: segnali delle ultime 24 ore con livello "importante" non ancora notificati. */
export async function inviaDigest(sql: postgres.Sql): Promise<{ inviati: number }> {
  const righe = await sql.unsafe<SegnaleCompleto[]>(`
    select ${SELECT_SEGNALE_COMPLETO}
    from signals s left join competitors c on c.id = s.competitor_id
    where s.created_at > now() - interval '24 hours' and s.pertinente
      and not exists (select 1 from alerts a where a.signal_id = s.id)
    order by s.rilevanza desc nulls last`);
  const daInviare = righe
    .map((s) => ({ s, e: valuta(s) }))
    .filter((x): x is { s: SegnaleCompleto; e: { livello: "importante"; regola: string } } => x.e.livello === "importante");
  if (!daInviare.length) return { inviati: 0 };
  const testo = [
    `:newspaper: *Digest CI delle 17:00* — ${daInviare.length} segnali importanti`,
    ...daInviare.map(({ s, e }) => `• ${testoAlert(s, e.regola, process.env.APP_URL).replace(/\n/g, "\n   ")}`),
  ].join("\n\n");
  const canale = await inviaSlack(testo);
  for (const { s, e } of daInviare) {
    await sql`insert into alerts (signal_id, regola, livello, canale) values (${s.id}, ${e.regola}, 'importante', ${canale})`;
  }
  return { inviati: daInviare.length };
}
