// Test di regressione del classificatore con Claude vero (costa qualche centesimo per esecuzione).
// Casi: tabella "Esempi di controllo" di prompts/classifica-segnale.md.
// Uso: ANTHROPIC_API_KEY=... npm run eval:classificatore
import { claude, type Classificazione } from "../lib/llm.ts";

interface Caso {
  titolo: string;
  fonte: string;
  source_type: string;
  competitor_query: string;
  atteso: (c: Classificazione) => string | null; // null = ok, altrimenti il motivo
}

const casi: Caso[] = [
  {
    titolo: "E-Mobility: WROOM chiude il primo anno con 800mila € di fatturato",
    fonte: "Testata online", source_type: "discovery", competitor_query: "nessuno (query di tema)",
    atteso: (c) => (c.pertinente ? "doveva essere non pertinente" : null),
  },
  {
    titolo: "Se al party Men of the Year 2026 di GQ Italia si celebra lo stile",
    fonte: "GQ Italia", source_type: "news_rss", competitor_query: "nessuno (query di tema)",
    atteso: (c) => (c.pertinente ? "doveva essere non pertinente" : null),
  },
  {
    titolo: "We're #hiring a new Partner Account Manager & Business Development - Italian Market",
    fonte: "LinkedIn", source_type: "linkedin_company", competitor_query: "Factorial",
    atteso: (c) => (c.tipo !== "hiring" ? `tipo ${c.tipo}` : c.paese !== "IT" ? `paese ${c.paese}` : c.rilevanza < 0.8 ? `rilevanza ${c.rilevanza}` : null),
  },
  {
    titolo: "Factorial busca Account Executive con italiano nativo (Barcelona)",
    fonte: "LinkedIn", source_type: "linkedin_company", competitor_query: "Factorial",
    atteso: (c) => (c.tipo !== "hiring" ? `tipo ${c.tipo}` : c.lingua_richiesta?.toLowerCase() !== "italiano" ? `lingua ${c.lingua_richiesta}` : c.rilevanza < 0.8 ? `rilevanza ${c.rilevanza}` : null),
  },
  {
    titolo: "New in Personio: the Analytics Agent builds reports on request",
    fonte: "LinkedIn", source_type: "linkedin_company", competitor_query: "Personio",
    atteso: (c) => (c.tipo !== "release" ? `tipo ${c.tipo}` : c.area !== "AI features" ? `area ${c.area}` : c.rilevanza < 0.8 ? `rilevanza ${c.rilevanza}` : null),
  },
  {
    titolo: "Questo Black Friday niente sconti da parte nostra",
    fonte: "LinkedIn", source_type: "linkedin_company", competitor_query: "nCore HR",
    atteso: (c) => (c.tipo !== "campagna" ? `tipo ${c.tipo}` : c.rilevanza > 0.5 ? `rilevanza ${c.rilevanza}` : null),
  },
];

let falliti = 0;
for (const k of casi) {
  const c = await claude.classifica({ fonte: k.fonte, source_type: k.source_type, data: "2026-11-27", competitor_query: k.competitor_query, url: "", titolo: k.titolo, testo: k.titolo });
  const errore = k.atteso(c);
  if (errore) falliti++;
  console.log(`${errore ? "✗" : "✓"} ${k.titolo}${errore ? ` — ${errore}` : ""}`);
}
console.log(`\n${casi.length - falliti}/${casi.length} casi corretti`);
process.exit(falliti ? 1 : 0);
