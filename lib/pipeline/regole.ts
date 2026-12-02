// Classificatore a regole (parole chiave): nessun servizio esterno, nessun costo a consumo.
// Segue le categorie di prompts/classifica-segnale.md, ma con regole fisse: è meno preciso di un LLM,
// quindi i segnali vanno confermati con il pulsante "Pertinente / Non pertinente" della dashboard.
import { competitors, trovaCompetitor, type Competitor } from "../config.ts";

export interface Classificazione {
  pertinente: boolean;
  motivo_non_pertinente: string | null;
  competitor: string | null; // id
  soggetto: string | null;
  sezione: "Competitor" | "Tema" | "Discovery";
  tema: string | null;
  tipo: string;
  area: string | null;
  paese: string | null;
  lingua_richiesta: string | null;
  rilevanza: number;
  confidenza: number;
  sentiment: "positivo" | "neutro" | "negativo";
  riassunto: string;
  impatto_cving: string | null;
}

export interface InputRegole {
  titolo: string;
  testo: string;
  tipoFonte: string;
  competitorQuery: string | null; // id del competitor della query o dell'ingest
}

// Parole che rendono un testo pertinente al mondo HR / recruiting / lavoro.
const HR = /\b(hr|risorse umane|human resources|recruit\w*|selezione|assunzion\w*|hiring|ats|candidat\w*|dipendent\w*|lavor\w*|employer|talent\w*|onboarding|payroll|buste paga|paghe|welfare|people|personale|job|carrier\w*|career\w*|hr ?tech|software hr|gestionale)\b/i;
// Settori che nel rumore attuale finivano tra i segnali (WROOM, Vogue/GQ, ...).
const FUORI_TEMA = /\b(e-?mobility|mobilità elettrica|colonnin\w*|ricarica|moda|fashion|vogue|gq|party|calcio|serie a|ricetta|oroscopo|meteo|celebrity|gossip)\b/i;

interface RegolaTipo {
  tipo: string;
  re: RegExp;
  rilevanza: number;
}

// In ordine: la prima che corrisponde decide il tipo.
const TIPI: RegolaTipo[] = [
  { tipo: "acquisizione", re: /\b(acquisi\w*|acquires?|acquired|acquisition|rileva(to)?|fusione|merger)\b/i, rilevanza: 0.95 },
  { tipo: "pricing_change", re: /\b(prezz\w*|pricing|listino|piani? tariffar\w*|nuovo piano|price increase|aumento (dei )?prezz\w*)\b/i, rilevanza: 0.9 },
  { tipo: "hiring", re: /(#hiring|\bwe('| a)re hiring\b|\bhiring\b|\bcerchiamo\b|\bstiamo cercando\b|\bposizione aperta\b|\bjoin (our|the) team\b|\bunisciti\b|\bopen (role|position)\b|\bbusca\b)/i, rilevanza: 0.7 },
  { tipo: "release", re: /\b(lancia\w*|launch\w*|nuova funzionalit\w*|nuove funzionalit\w*|new feature|release\w*|rilascia\w*|introduc\w*|new in|novit[àa] di prodotto|aggiornamento|update|agent|copilot|co-pilot)\b/i, rilevanza: 0.75 },
  { tipo: "partnership", re: /\b(partnership|partner|accordo|collaborazione|integrazione con|integrates? with|alleanza)\b/i, rilevanza: 0.65 },
  { tipo: "normativa", re: /\b(ai act|d\.?\s?lgs|decreto|direttiva|regolamento|normativ\w*|gdpr|trasparenza (retributiva|salariale)|legge)\b/i, rilevanza: 0.7 },
  { tipo: "evento", re: /\b(webinar|evento|event|fiera|conference|conferenza|summit|meetup|workshop|hr day|salone)\b/i, rilevanza: 0.55 },
  { tipo: "campagna", re: /\b(black friday|promo\w*|sconto|sconti|offerta|campagna|campaign)\b/i, rilevanza: 0.4 },
  { tipo: "recensione", re: /\b(recension\w*|review\w*|g2|capterra|rating)\b/i, rilevanza: 0.5 },
  { tipo: "opinione", re: /\b(intervista|opinione|secondo|trend|report|ricerca|survey|sondaggio|studio)\b/i, rilevanza: 0.4 },
];

const AREE: [string, RegExp][] = [
  ["AI features", /\b(ai|a\.i\.|intelligenza artificiale|artificial intelligence|agent\w*|copilot|co-pilot|gpt|llm|machine learning|genai)\b/i],
  ["Payroll / Compensi", /\b(payroll|buste paga|paghe|cedolin\w*|compens\w*|retribu\w*|salari\w*)\b/i],
  ["Time & Attendance", /\b(presenz\w*|timesheet|turni|ferie|attendance|time tracking|rilevazione)\b/i],
  ["Performance Management", /\b(performance|valutazion\w*|okr|feedback 360|obiettivi)\b/i],
  ["Onboarding", /\b(onboarding|inserimento)\b/i],
  ["ATS / Recruiting", /\b(ats|recruit\w*|selezione|candidat\w*|career page|job posting|annunci)\b/i],
  ["Integrazioni principali", /\b(integrazion\w*|integrat\w*|api|marketplace)\b/i],
  ["Mobile experience", /\b(app mobile|mobile app|ios|android)\b/i],
  ["Compliance (GDPR, Italia)", /\b(gdpr|privacy|compliance|whistleblowing)\b/i],
];

const TEMI: [string, RegExp][] = [
  ["AI Act e lavoro", /\bai act\b/i],
  ["Trasparenza retributiva", /\btrasparenza (retributiva|salariale)\b|pay transparency/i],
  ["Recruiting & AI", /\b(recruit\w*|selezione|hiring)\b[\s\S]*\b(ai|intelligenza artificiale)\b|\b(ai|intelligenza artificiale)\b[\s\S]*\b(recruit\w*|selezione|hiring)\b/i],
  ["Employer branding", /\bemployer branding\b/i],
  ["Welfare & organizzazione", /\b(welfare|smart working|lavoro ibrido|settimana corta)\b/i],
  ["HR Tech Italia", /\b(hr ?tech|startup hr|software hr)\b/i],
];

const ITALIA = /\b(ital(ia|y|ian|iano|iana)|milano|roma|torino|bologna|napoli|mercato italiano)\b/i;
const LINGUA_IT = /\b(italiano|italian)\b.*\b(madrelingua|native|nativo|fluent|fluente|speaker|speaking)\b|\b(native|fluent|madrelingua)\b.*\b(italian|italiano)\b|\bitalian[- ]speaking\b|\bcon italiano\b/i;

/** Il nome del competitor compare nel testo? (evita le citazioni di sfuggita su altro). */
function citato(c: Competitor, testo: string): boolean {
  const nomi = [c.nome, c.nome.replace(/\s*\(.*\)\s*/, ""), ...(c.nome.match(/\(([^)]+)\)/)?.slice(1) ?? [])];
  return nomi.some((n) => n.trim().length > 2 && new RegExp(`\\b${n.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(testo));
}

function arrotonda(n: number) {
  return Math.round(Math.min(1, Math.max(0, n)) * 100) / 100;
}

export function classificaConRegole(i: InputRegole): Classificazione {
  const testo = `${i.titolo}\n${i.testo}`;
  const daQuery = i.competitorQuery ? trovaCompetitor(i.competitorQuery) : null;
  // Competitor: quello della query/ingest se citato (o se il post viene dal suo canale), altrimenti il primo citato.
  const canaleProprio = ["linkedin_company", "instagram", "pricing_page", "changelog", "help_center_ai", "eventi", "job_postings"].includes(i.tipoFonte);
  const competitor =
    (daQuery && (canaleProprio || citato(daQuery, testo)) ? daQuery : null) ??
    competitors.find((c) => c.stato !== "escluso" && citato(c, testo)) ??
    null;

  const regolaTipo = TIPI.find((t) => t.re.test(testo));
  const tipo = regolaTipo?.tipo ?? "altro";
  const area = AREE.find(([, re]) => re.test(testo))?.[0] ?? null;
  const tema = TEMI.find(([, re]) => re.test(testo))?.[0] ?? null;
  const paese = ITALIA.test(testo) ? "IT" : null;
  const lingua = tipo === "hiring" && LINGUA_IT.test(testo) ? "italiano" : null;
  const hr = HR.test(testo) || canaleProprio;

  let rilevanza = regolaTipo?.rilevanza ?? 0.3;
  if (tipo === "release" && area === "AI features") rilevanza += 0.15;
  if (tipo === "hiring" && (paese === "IT" || lingua)) rilevanza += 0.15;
  if (tipo === "partnership" && paese === "IT") rilevanza += 0.1;
  if (!competitor && !tema) rilevanza -= 0.1;

  const sezione: Classificazione["sezione"] = i.tipoFonte === "discovery" && !competitor ? "Discovery" : competitor ? "Competitor" : "Tema";

  let motivo: string | null = null;
  if (FUORI_TEMA.test(testo) && !competitor) motivo = "settore non HR (parole chiave fuori tema)";
  else if (!hr && !competitor) motivo = "nessun riferimento a HR, recruiting o lavoro";
  else if (daQuery && !competitor && !tema) motivo = `${daQuery.nome} non è citato nel testo`;
  else if (sezione === "Discovery" && !/\b(startup|software|piattaforma|platform|app|saas|lancia|round|finanziament\w*)\b/i.test(testo))
    motivo = "discovery senza indizi di un'azienda di software HR";

  // Confidenza: alta se tipo e soggetto sono riconosciuti, bassa se si va a intuito.
  const confidenza = arrotonda(0.45 + (regolaTipo ? 0.2 : 0) + (competitor || tema ? 0.15 : 0) + (area ? 0.05 : 0));

  return {
    pertinente: motivo === null,
    motivo_non_pertinente: motivo,
    competitor: competitor?.id ?? null,
    soggetto: competitor?.nome ?? tema ?? null,
    sezione,
    tema,
    tipo,
    area,
    paese,
    lingua_richiesta: lingua,
    rilevanza: arrotonda(rilevanza),
    confidenza,
    sentiment: "neutro",
    riassunto: i.titolo.slice(0, 300),
    impatto_cving: null,
  };
}
