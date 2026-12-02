// Report settimanale generato dai dati, senza chiamate a servizi esterni.
// Segue la struttura di prompts/05-report-settimanale.md: le sezioni con fatti e numeri si compilano
// da sole; "Pattern emergenti" e "Azioni raccomandate" restano da scrivere a mano, perché richiedono un giudizio.
import type postgres from "postgres";
import { competitors, punteggiCving } from "../config.ts";
import { dataBreve, intervalloSettimana } from "../util.ts";
import { metricheSettimana, type MetricheSettimana } from "./metriche.ts";

export interface SegnaleReport {
  competitor_id: string | null;
  competitor: string | null;
  sezione: string;
  tipo: string;
  area: string | null;
  tema: string | null;
  titolo: string;
  fonte: string | null;
  data_evento: Date | string | null;
  link: string | null;
  rilevanza: number;
  pertinente: boolean;
  paese: string | null;
}

const TIPI_PRODOTTO = new Set(["release"]);
const TIPI_PARTNERSHIP = new Set(["partnership", "campagna", "evento"]);

/** Livello di attenzione con i criteri di prompts/05 (Alto / Medio / Basso). */
export function livelloAttenzione(
  segnali: SegnaleReport[],
  picco: boolean,
  punteggi: Record<string, number | null> = punteggiCving(),
): "Alto" | "Medio" | "Basso" {
  const alto = segnali.some(
    (s) =>
      s.tipo === "pricing_change" ||
      s.tipo === "acquisizione" ||
      (s.tipo === "release" && s.area && (punteggi[s.area] ?? 99) <= 2) ||
      ((s.tipo === "hiring" || s.tipo === "partnership") && s.paese === "IT"),
  );
  if (alto || picco) return "Alto";
  if (segnali.some((s) => s.tipo === "release" || s.tipo === "partnership" || s.tipo === "evento" || s.tipo === "campagna")) return "Medio";
  return "Basso";
}

const cita = (s: SegnaleReport) => {
  const data = s.data_evento ? dataBreve(s.data_evento) : "";
  const fonte = [s.fonte, data].filter(Boolean).join(", ");
  const link = s.link && /^https?:\/\//.test(s.link) ? `[${fonte || "fonte"}](${s.link})` : fonte;
  return link ? ` (${link})` : "";
};

const cella = (x: string) => x.replace(/\|/g, "/").replace(/\n/g, " ");

export function componiReport(settimana: string, segnali: SegnaleReport[], m: MetricheSettimana): string {
  const { inizio, fine } = intervalloSettimana(settimana);
  const pertinenti = segnali.filter((s) => s.pertinente).sort((a, b) => b.rilevanza - a.rilevanza);
  const monitorati = competitors.filter((c) => c.stato === "monitorato");
  const picchi = new Set(m.picchi_sov.map((p) => p.competitor));

  const righe: string[] = [];
  righe.push(`# Report CI ${settimana} (${dataBreve(inizio)} – ${dataBreve(fine)})`, "");
  righe.push(
    `_Generato automaticamente dai segnali classificati con regole fisse: ${m.segnali.pertinenti} pertinenti, ${m.segnali.scartati} scartati. Verificare i segnali prima di usarli all'esterno._`,
    "",
  );

  righe.push("## 1. Executive Summary", "");
  const top = pertinenti.filter((s) => s.rilevanza >= 0.6).slice(0, 5);
  if (top.length === 0) righe.push("- Nessun segnale con rilevanza ≥ 0,6 questa settimana.");
  for (const s of top) righe.push(`- **${s.competitor ?? s.tema ?? "Tema"}** · ${s.tipo}: ${s.titolo}${cita(s)}`);
  for (const p of m.picchi_sov)
    righe.push(`- **${competitors.find((c) => c.id === p.competitor)?.nome ?? p.competitor}**: Share of Voice al ${Math.round(p.quota * 100)}% (+${Math.round(p.variazione * 100)}% sulla media di 4 settimane).`);
  righe.push("");

  righe.push("## 2. Tabella competitor", "");
  righe.push("| Competitor | Novità della settimana | Partnership/Campagne | Prodotto & Posizionamento | Livello di attenzione |");
  righe.push("|---|---|---|---|---|");
  for (const c of monitorati) {
    const sc = pertinenti.filter((s) => s.competitor_id === c.id);
    const novita = sc.filter((s) => !TIPI_PRODOTTO.has(s.tipo) && !TIPI_PARTNERSHIP.has(s.tipo)).slice(0, 2);
    const partn = sc.filter((s) => TIPI_PARTNERSHIP.has(s.tipo)).slice(0, 2);
    const prod = sc.filter((s) => TIPI_PRODOTTO.has(s.tipo)).slice(0, 2);
    const elenco = (xs: SegnaleReport[]) => (xs.length ? xs.map((s) => cella(s.titolo) + cita(s)).join("<br>") : "–");
    righe.push(
      `| ${c.nome} | ${sc.length ? elenco(novita) : "Nessuna novità"} | ${elenco(partn)} | ${elenco(prod)} | ${livelloAttenzione(sc, picchi.has(c.id))} |`,
    );
  }
  righe.push("");

  righe.push("## 3. Pattern emergenti e insight strategici", "");
  righe.push("_Da compilare: richiede una lettura dei segnali da parte di una persona._", "");
  const temi = new Map<string, number>();
  for (const s of pertinenti) if (s.tema) temi.set(s.tema, (temi.get(s.tema) ?? 0) + 1);
  if (temi.size) {
    righe.push("Temi più ricorrenti questa settimana:");
    for (const [t, n] of [...temi].sort((a, b) => b[1] - a[1]).slice(0, 5)) righe.push(`- ${t}: ${n} segnali`);
    righe.push("");
  }

  righe.push("## 4. Nuovi player emersi", "");
  const nuovi = pertinenti.filter((s) => s.sezione === "Discovery");
  if (!nuovi.length) righe.push("Nessun nuovo player pertinente");
  for (const s of nuovi) righe.push(`- ${s.titolo}${cita(s)}`);
  righe.push("");

  righe.push("## 5. Azioni raccomandate per Product e Sales", "");
  righe.push("_Da compilare: le azioni prese in carico durante la settimana sono nella pagina Azioni della dashboard._", "");

  righe.push("## Metriche", "");
  righe.push("| Competitor | Share of Voice | Media 4 sett. | AI Density |", "|---|---|---|---|");
  const pct = (v: number | undefined) => (v === undefined ? "–" : `${Math.round(v * 100)}%`);
  for (const c of monitorati) righe.push(`| ${c.nome} | ${pct(m.sov[c.id])} | ${pct(m.sov_media_4w[c.id])} | ${pct(m.ai_density[c.id])} |`);
  righe.push("");
  return righe.join("\n");
}

export async function generaReport(sql: postgres.Sql, settimana: string): Promise<{ segnali: number }> {
  const segnali = await sql<SegnaleReport[]>`
    select s.competitor_id, coalesce(c.nome, s.soggetto) as competitor, s.sezione, s.tipo, s.area, s.tema, s.titolo,
           s.fonte, s.data_evento, s.link, coalesce(s.rilevanza, 0)::float as rilevanza, s.pertinente, s.paese
    from signals s left join competitors c on c.id = s.competitor_id
    where s.settimana = ${settimana}`;
  const metriche = await metricheSettimana(sql, settimana);
  const md = componiReport(settimana, segnali, metriche);
  await sql`
    insert into weekly_reports (settimana, contenuto_md, stato, verifiche, input)
    values (${settimana}, ${md}, 'ok', null, ${sql.json({ metriche, n_segnali: segnali.length } as never)})
    on conflict (settimana) do update set contenuto_md = excluded.contenuto_md, stato = excluded.stato,
      verifiche = excluded.verifiche, input = excluded.input, created_at = now()`;
  return { segnali: segnali.length };
}
