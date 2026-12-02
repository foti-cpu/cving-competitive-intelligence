// Chiamate a Claude: classificazione dei segnali, riassunto dei diff di pagina, report settimanale.
// I prompt vengono da prompts/*.md (via lib/generated/config.json). L'output JSON è vincolato
// da uno schema (structured outputs) e validato con Zod, come chiede docs/04 §6.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { config } from "./config.ts";
import { compila } from "./parsing.ts";

export const MODELLO = process.env.CLAUDE_MODEL || "claude-opus-5-5";
// Se il modello rifiuta per policy, il server riprova sul modello di riserva previsto.
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

const TIPI = ["release", "pricing_change", "partnership", "acquisizione", "hiring", "evento", "campagna", "opinione", "normativa", "recensione", "altro"] as const;
const AREE = ["ATS / Recruiting", "Onboarding", "Performance Management", "Payroll / Compensi", "Time & Attendance", "AI features", "Mobile experience", "Integrazioni principali", "Compliance (GDPR, Italia)"] as const;

export const SchemaClassificazione = z.object({
  pertinente: z.boolean(),
  motivo_non_pertinente: z.string().nullable(),
  competitor: z.string().nullable(),
  soggetto: z.string().nullable(),
  sezione: z.enum(["Competitor", "Tema", "Discovery"]),
  tema: z.string().nullable(),
  tipo: z.enum(TIPI),
  area: z.enum(AREE).nullable(),
  paese: z.string().nullable(),
  lingua_richiesta: z.string().nullable(),
  rilevanza: z.number(),
  confidenza: z.number(),
  sentiment: z.enum(["positivo", "neutro", "negativo"]),
  riassunto: z.string(),
  impatto_cving: z.string().nullable(),
});
export type Classificazione = z.infer<typeof SchemaClassificazione>;

export const SchemaAnalisiDiff = z.object({
  cambio_rilevante: z.boolean(),
  tipo: z.enum(["pricing_change", "release", "documentazione", "nessuno"]),
  cambiamenti: z.array(
    z.object({ cosa: z.string(), prima: z.string().nullable(), dopo: z.string().nullable(), area: z.string().nullable() }),
  ),
  titolo: z.string(),
  riassunto: z.string(),
  impatto_cving: z.string(),
  rilevanza: z.number(),
  confidenza: z.number(),
});
export type AnalisiDiff = z.infer<typeof SchemaAnalisiDiff>;

export interface InputClassificazione {
  fonte: string;
  source_type: string;
  data: string;
  competitor_query: string;
  url: string;
  titolo: string;
  testo: string;
}

export interface InputDiff {
  competitor: string;
  tipo_fonte: string;
  url: string;
  data_precedente: string;
  data_attuale: string;
  diff_md: string;
}

/** Interfaccia iniettabile: nei test si usa un finto LLM, in produzione Claude. */
export interface Llm {
  classifica(input: InputClassificazione): Promise<Classificazione>;
  analizzaDiff(input: InputDiff): Promise<AnalisiDiff>;
  generaReport(messaggioUtente: string): Promise<string>;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

export class RifiutoModello extends Error {}

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  client ??= new Anthropic({ maxRetries: 3 });
  return client;
}

function controllaStop(r: { stop_reason: string | null; stop_details?: { category?: string | null } | null }) {
  if (r.stop_reason === "refusal") throw new RifiutoModello(`Il modello ha rifiutato (categoria: ${r.stop_details?.category ?? "n.d."})`);
  if (r.stop_reason === "max_tokens") throw new Error("Risposta troncata (max_tokens)");
}

export function testoPerClassificatore(testo: string): string {
  // Il template del prompt prevede esplicitamente il testo troncato a 3000 caratteri.
  return testo.length > 3000 ? testo.slice(0, 3000) : testo;
}

export const claude: Llm = {
  async classifica(input) {
    const p = config.prompts.classifica;
    const r = await anthropic().beta.messages.parse({
      model: MODELLO,
      max_tokens: 8000,
      ...FALLBACK,
      cache_control: { type: "ephemeral" },
      output_config: { effort: "low", format: betaZodOutputFormat(SchemaClassificazione) },
      system: p.system,
      messages: [
        {
          role: "user",
          content: compila(p.user, { ...input, testo_troncato_a_3000_caratteri: testoPerClassificatore(input.testo) }),
        },
      ],
    });
    controllaStop(r);
    const out = r.parsed_output;
    if (!out) throw new Error("Output del classificatore non valido");
    return { ...out, rilevanza: clamp01(out.rilevanza), confidenza: clamp01(out.confidenza) };
  },

  async analizzaDiff(input) {
    const p = config.prompts.riassunto;
    const r = await anthropic().beta.messages.parse({
      model: MODELLO,
      max_tokens: 16000,
      ...FALLBACK,
      output_config: { effort: "medium", format: betaZodOutputFormat(SchemaAnalisiDiff) },
      system: p.system,
      messages: [{ role: "user", content: compila(p.user, { ...input }) }],
    });
    controllaStop(r);
    const out = r.parsed_output;
    if (!out) throw new Error("Output dell'analisi diff non valido");
    return { ...out, rilevanza: clamp01(out.rilevanza), confidenza: clamp01(out.confidenza) };
  },

  async generaReport(messaggioUtente) {
    const stream = anthropic().beta.messages.stream({
      model: MODELLO,
      max_tokens: 64000,
      ...FALLBACK,
      output_config: { effort: "high" },
      system: config.prompts.report.system,
      messages: [{ role: "user", content: messaggioUtente }],
    });
    const r = await stream.finalMessage();
    controllaStop(r);
    return r.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join("")
      .trim();
  },
};

export function haLlm(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}
