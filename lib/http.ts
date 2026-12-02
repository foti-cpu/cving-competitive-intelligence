// Client HTTP per i collector: rispetta robots.txt e il limite di richieste per dominio
// (config/sources.yaml → defaults), con retry su errori temporanei.
import { config } from "./config.ts";
import { pausa } from "./util.ts";

export const USER_AGENT = "CVingCompetitiveIntelligenceBot/0.1 (+monitoraggio di pagine pubbliche)";

const ultimaRichiesta = new Map<string, number>();
const cacheRobots = new Map<string, RegoleRobots>();

export interface RegoleRobots {
  allow: string[];
  disallow: string[];
}

/** Estrae le regole valide per il nostro user agent (o per *) da un robots.txt. */
export function parseRobots(testo: string, agente = "CVingCompetitiveIntelligenceBot"): RegoleRobots {
  const gruppi: { agenti: string[]; allow: string[]; disallow: string[] }[] = [];
  let corrente: (typeof gruppi)[number] | null = null;
  let ultimaEraAgente = false;
  for (const grezza of testo.split(/\r?\n/)) {
    const riga = grezza.replace(/#.*/, "").trim();
    const m = riga.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const [, chiave, valore] = m;
    const k = chiave.toLowerCase();
    if (k === "user-agent") {
      if (!corrente || !ultimaEraAgente) {
        corrente = { agenti: [], allow: [], disallow: [] };
        gruppi.push(corrente);
      }
      corrente.agenti.push(valore.toLowerCase());
      ultimaEraAgente = true;
    } else {
      ultimaEraAgente = false;
      if (!corrente) continue;
      if (k === "allow" && valore) corrente.allow.push(valore);
      if (k === "disallow" && valore) corrente.disallow.push(valore);
    }
  }
  const nostro = gruppi.find((g) => g.agenti.some((a) => a !== "*" && agente.toLowerCase().includes(a)));
  const g = nostro ?? gruppi.find((x) => x.agenti.includes("*"));
  return { allow: g?.allow ?? [], disallow: g?.disallow ?? [] };
}

function corrisponde(regola: string, percorso: string): number {
  // Supporta * e $ come da RFC 9309; restituisce la lunghezza della regola se corrisponde, altrimenti -1.
  const re = new RegExp(
    "^" + regola.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$").replace(/\$$/, "$"),
  );
  return re.test(percorso) ? regola.length : -1;
}

export function consentito(regole: RegoleRobots, percorso: string): boolean {
  const a = Math.max(-1, ...regole.allow.map((r) => corrisponde(r, percorso)));
  const d = Math.max(-1, ...regole.disallow.map((r) => corrisponde(r, percorso)));
  return d < 0 || a >= d;
}

async function regoleRobots(origine: string): Promise<RegoleRobots> {
  const inCache = cacheRobots.get(origine);
  if (inCache) return inCache;
  let regole: RegoleRobots = { allow: [], disallow: [] };
  try {
    const r = await fetch(`${origine}/robots.txt`, { headers: { "user-agent": USER_AGENT }, signal: AbortSignal.timeout(10000) });
    if (r.ok) regole = parseRobots(await r.text());
    else if (r.status === 401 || r.status === 403) regole = { allow: [], disallow: ["/"] };
  } catch {
    // robots.txt irraggiungibile: RFC 9309 consente di procedere
  }
  cacheRobots.set(origine, regole);
  return regole;
}

/** sources.yaml: `rispetta_robots_txt` del tipo di fonte, altrimenti quello in `defaults`. */
export function rispettaRobots(tipoFonte: string): boolean {
  const v = config.sources.fonti[tipoFonte]?.rispetta_robots_txt;
  return typeof v === "boolean" ? v : config.sources.defaults.rispetta_robots_txt;
}

export class BloccatoDaRobots extends Error {
  constructor(url: string) {
    super(`robots.txt non consente ${url}`);
  }
}

async function rispettaLimite(host: string) {
  const rps = config.sources.defaults.rate_limit_per_domain_rps || 1;
  const intervallo = 1000 / rps;
  const ora = Date.now();
  const prossima = (ultimaRichiesta.get(host) ?? 0) + intervallo;
  ultimaRichiesta.set(host, Math.max(ora, prossima));
  if (prossima > ora) await pausa(prossima - ora);
}

/** GET di una pagina pubblica, con robots.txt, limite per dominio e retry. */
export async function scarica(url: string, opz: { accept?: string; rispettaRobots?: boolean } = {}): Promise<string> {
  const u = new URL(url);
  if (opz.rispettaRobots ?? config.sources.defaults.rispetta_robots_txt) {
    const regole = await regoleRobots(u.origin);
    if (!consentito(regole, u.pathname + u.search)) throw new BloccatoDaRobots(url);
  }
  const { tentativi } = config.sources.defaults.retry;
  let ultimoErrore: unknown;
  for (let t = 0; t < tentativi; t++) {
    await rispettaLimite(u.host);
    try {
      const r = await fetch(url, {
        headers: { "user-agent": USER_AGENT, accept: opz.accept ?? "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "accept-language": "it-IT,it;q=0.9,en;q=0.8" },
        signal: AbortSignal.timeout(20000),
        redirect: "follow",
      });
      if (r.ok) return await r.text();
      ultimoErrore = new Error(`HTTP ${r.status} su ${url}`);
      if (r.status < 500 && r.status !== 429) break; // errore definitivo
    } catch (e) {
      ultimoErrore = e;
    }
    // Backoff breve dentro la stessa funzione serverless; il retry lungo lo fa il cron successivo.
    if (t < tentativi - 1) await pausa(Math.min(2000 * 2 ** t, 8000));
  }
  throw ultimoErrore;
}
