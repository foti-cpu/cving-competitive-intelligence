// Job schedulati (vercel.json → crons), eseguibili anche da `npm run job <nome>`.
import { raccogliNews } from "./collectors/news.ts";
import { raccogliPagine } from "./collectors/pagine.ts";
import { db } from "./db.ts";
import { inviaDigest } from "./pipeline/alerts.ts";
import { classificaCoda } from "./pipeline/classifica.ts";
import { aggiornaFoglio, haFoglio } from "./pipeline/foglio.ts";
import { metricheSettimana } from "./pipeline/metriche.ts";
import { generaReport } from "./pipeline/report.ts";
import { preparaDb } from "./seed.ts";
import { inviaSlack } from "./slack.ts";
import { settimanaIso, settimanaPrecedente } from "./util.ts";

export const JOBS = ["news", "pagine", "classifica", "digest", "report", "foglio"] as const;
export type NomeJob = (typeof JOBS)[number];

/** Durata massima di una funzione (vercel.json); il job si ferma prima per chiudere i log. */
export const DURATA_MAX_S = Number(process.env.JOB_MAX_SECONDS ?? 300);

function lunediARoma(d = new Date()): boolean {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "Europe/Rome" }).format(d) === "Mon";
}

export function settimanaDaRiportare(d = new Date()): string {
  return settimanaPrecedente(settimanaIso(d));
}

export async function eseguiJob(
  nome: NomeJob,
  opz: { forzaSettimanale?: boolean; settimana?: string } = {},
): Promise<Record<string, unknown>> {
  const sql = db();
  await preparaDb(sql);
  const scadenza = Date.now() + (DURATA_MAX_S - 30) * 1000;
  const settimanale = opz.forzaSettimanale || lunediARoma();

  switch (nome) {
    case "news": {
      const tipi: ("news_rss" | "discovery")[] = settimanale ? ["news_rss", "discovery"] : ["news_rss"];
      const raccolta = await raccogliNews(sql, { tipi, scadenza });
      return { raccolta, classificazione: await classificaCoda(sql, { scadenza }) };
    }
    case "pagine": {
      const tipi = settimanale ? ["pricing_page", "changelog", "help_center_ai", "eventi"] : ["pricing_page", "changelog"];
      return { raccolta: await raccogliPagine(sql, { tipi, scadenza }) };
    }
    case "classifica":
      return classificaCoda(sql, { scadenza });
    case "digest":
      return inviaDigest(sql);
    case "report": {
      const settimana = opz.settimana ?? settimanaDaRiportare();
      const report = await generaReport(sql, settimana);
      const metriche = await metricheSettimana(sql, settimana);
      for (const p of metriche.picchi_sov) {
        // Regola picco_share_of_voice (alerts.yaml): livello importante.
        await inviaSlack(
          `:chart_with_upwards_trend: *Picco di Share of Voice* — ${p.competitor}: ${(p.quota * 100).toFixed(0)}% in ${settimana} contro una media di ${(p.media_4w * 100).toFixed(0)}% nelle 4 settimane precedenti (+${(p.variazione * 100).toFixed(0)}%).`,
        );
      }
      await inviaSlack(`:bar_chart: Report CI ${settimana} pronto${process.env.APP_URL ? `: <${process.env.APP_URL}/report/${settimana}|apri>` : ""}`);
      const foglio = haFoglio() ? await aggiornaFoglio(sql, settimana) : { saltato: "foglio Google non configurato" };
      return { settimana, report, picchi_sov: metriche.picchi_sov, foglio };
    }
    case "foglio": {
      if (!haFoglio()) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON e GOOGLE_SHEET_ID non impostate");
      const settimana = opz.settimana ?? settimanaDaRiportare();
      return { settimana, ...(await aggiornaFoglio(sql, settimana)) };
    }
  }
}

export function isJob(x: string): x is NomeJob {
  return (JOBS as readonly string[]).includes(x);
}
