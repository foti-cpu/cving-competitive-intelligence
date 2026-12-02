import generata from "./generated/config.json" with { type: "json" };
import type { PromptEstratto } from "./parsing.ts";

export interface Competitor {
  id: string;
  nome: string;
  tipo: "suite" | "ats" | "suite_mid" | "altro";
  paese?: string | null;
  stato: "monitorato" | "candidato" | "escluso";
  sito?: string | null;
  linkedin?: string | null;
  instagram?: string | null;
  prezzi?: string | null;
  changelog?: string[] | null;
  help_ai?: string | null;
  eventi?: string | null;
  carriere?: string | null;
}

export interface CondizioneAlert {
  tipo?: string;
  paese?: string;
  lingua_richiesta?: string;
  tema?: string;
  area_punteggio_cving_max?: number;
  rilevanza_min?: number;
  metrica?: string;
  [k: string]: unknown;
}

export interface RegolaAlert {
  nome: string;
  quando: CondizioneAlert;
  oppure?: CondizioneAlert;
  livello: "critico" | "importante" | "informativo";
}

export interface ConfigAlert {
  canali: Record<string, Record<string, unknown>>;
  owner: Record<string, string>;
  anti_rumore: { rilevanza_min: number; confidenza_min: number; max_alert_per_competitor_tipo_24h: number };
  regole: RegolaAlert[];
}

export interface ConfigFonte {
  strumento: string;
  cron: string;
  query?: { competitor?: string; temi?: string[] } | string[];
  lingue?: string[];
  filtro_pertinenza_min?: number;
  [k: string]: unknown;
}

export interface RigaMatrice {
  competitor: string;
  area: string;
  punteggio_0_4: string;
  nota: string;
  fonte: string;
  confidenza: string;
}

interface Config {
  urlDaVerificare: string[];
  competitors: { competitors: Competitor[]; da_rivalutare?: { id: string; motivo: string }[] };
  sources: {
    defaults: { timezone: string; rate_limit_per_domain_rps: number; rispetta_robots_txt: boolean; retry: { tentativi: number; backoff_secondi: number } };
    fonti: Record<string, ConfigFonte>;
  };
  alerts: ConfigAlert;
  prompts: Record<"classifica" | "riassunto" | "report" | "sentiment", PromptEstratto>;
  featureMatrix: RigaMatrice[];
}

export const config = generata as unknown as Config;

export const competitors = config.competitors.competitors;
export const competitorAttivi = competitors.filter((c) => c.stato !== "escluso");

/** Punteggi CVing per area (null se non ancora compilati). */
export function punteggiCving(): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const r of config.featureMatrix) {
    if (!/^cving/i.test(r.competitor)) continue;
    const n = r.punteggio_0_4.trim() === "" ? null : Number(r.punteggio_0_4);
    out[r.area] = Number.isFinite(n) ? n : null;
  }
  return out;
}

/** Riconduce il nome restituito dall'LLM (es. "Inrecruiting", "Zucchetti") all'id in anagrafica. */
export function trovaCompetitor(nome: string | null | undefined): Competitor | null {
  if (!nome) return null;
  const n = normalizza(nome);
  return (
    competitors.find((c) => c.id === n || normalizza(c.nome) === n) ??
    competitors.find((c) => {
      const cn = normalizza(c.nome);
      return cn.includes(n) || n.includes(normalizza(c.nome.replace(/\(.*\)/, "")));
    }) ??
    null
  );
}

function normalizza(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "").trim();
}
