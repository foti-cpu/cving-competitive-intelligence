// Report settimanale (prompts/05-report-settimanale.md) con le verifiche automatiche sull'output.
import type postgres from "postgres";
import { competitors, config, punteggiCving } from "../config.ts";
import type { Llm } from "../llm.ts";
import { compila } from "../parsing.ts";
import { dataBreve, intervalloSettimana } from "../util.ts";
import { metricheSettimana } from "./metriche.ts";

export interface Verifiche {
  sezioni: boolean;
  executive_summary_max_5: boolean;
  riga_per_competitor: boolean;
  competitor_mancanti: string[];
  link_inventati: string[];
  ok: boolean;
}

const SEZIONI = [/executive summary/i, /tabella competitor/i, /pattern emergenti/i, /nuovi player/i, /azioni raccomandate/i];

const nomeBreve = (nome: string) => nome.replace(/\s*\(.*\)\s*/, "").trim();

export function verificaReport(md: string, nomiCompetitor: string[], linkInput: Set<string>): Verifiche {
  const righe = md.split("\n");
  const posizioni = SEZIONI.map((re) => righe.findIndex((r) => re.test(r)));
  const sezioni = posizioni.every((p) => p >= 0);

  let bullet = 0;
  if (posizioni[0] >= 0) {
    const fine = posizioni[1] >= 0 ? posizioni[1] : righe.length;
    bullet = righe.slice(posizioni[0] + 1, fine).filter((r) => /^\s*([-*•]|\d+[.)])\s+/.test(r)).length;
  }

  const righeTabella = righe.filter((r) => r.trim().startsWith("|"));
  const mancanti = nomiCompetitor.filter(
    (n) => !righeTabella.some((r) => r.toLowerCase().includes(nomeBreve(n).toLowerCase())),
  );

  const link = [...md.matchAll(/https?:\/\/[^\s)\]>|"]+/g)].map((m) => m[0].replace(/[.,;:]+$/, ""));
  const inventati = [...new Set(link.filter((l) => !linkInput.has(l)))];

  const v = {
    sezioni,
    executive_summary_max_5: bullet > 0 && bullet <= 5,
    riga_per_competitor: mancanti.length === 0,
    competitor_mancanti: mancanti,
    link_inventati: inventati,
    ok: false,
  };
  v.ok = v.sezioni && v.executive_summary_max_5 && v.riga_per_competitor && inventati.length === 0;
  return v;
}

export async function generaReport(
  sql: postgres.Sql,
  llm: Llm,
  settimana: string,
): Promise<{ stato: "ok" | "da_revisionare"; verifiche: Verifiche; segnali: number }> {
  const { inizio, fine } = intervalloSettimana(settimana);
  const monitorati = competitors.filter((c) => c.stato === "monitorato");
  const segnali = await sql`
    select coalesce(c.nome, s.soggetto) as competitor, s.sezione, s.tipo, s.area, s.tema, s.titolo, s.riassunto,
           s.fonte, s.data_evento, s.link, s.rilevanza::float as rilevanza, s.pertinente
    from signals s left join competitors c on c.id = s.competitor_id
    where s.settimana = ${settimana}
    order by s.pertinente desc, s.rilevanza desc nulls last`;
  const metriche = await metricheSettimana(sql, settimana);
  const punteggi = punteggiCving();

  const messaggio = compila(config.prompts.report.user, {
    settimana,
    data_inizio: dataBreve(inizio),
    data_fine: dataBreve(fine),
    lista_competitor: monitorati.map((c) => c.nome).join(", "),
    feature_matrix_cving: Object.entries(punteggi)
      .map(([a, p]) => `${a}: ${p ?? "n.v. (da compilare)"}`)
      .join("\n"),
    metriche_json: JSON.stringify(metriche),
    segnali_jsonl: segnali
      .map((s) => JSON.stringify({ ...s, data: s.data_evento ? dataBreve(s.data_evento) : null, data_evento: undefined }))
      .join("\n"),
  });

  const link = new Set<string>(segnali.map((s) => s.link).filter(Boolean));
  let md = await llm.generaReport(messaggio);
  let v = verificaReport(md, monitorati.map((c) => c.nome), link);
  if (!v.ok) {
    md = await llm.generaReport(messaggio);
    v = verificaReport(md, monitorati.map((c) => c.nome), link);
  }
  const stato = v.ok ? "ok" : "da_revisionare";
  await sql`
    insert into weekly_reports (settimana, contenuto_md, stato, verifiche, input)
    values (${settimana}, ${md}, ${stato}, ${sql.json(v as never)}, ${sql.json({ metriche, n_segnali: segnali.length } as never)})
    on conflict (settimana) do update set contenuto_md = excluded.contenuto_md, stato = excluded.stato,
      verifiche = excluded.verifiche, input = excluded.input, created_at = now()`;
  return { stato, verifiche: v, segnali: segnali.length };
}
