import { describe, expect, it } from "vitest";
import { confrontoSicuro, verificaBearer } from "../lib/auth.ts";
import { parseRss } from "../lib/collectors/news.ts";
import { analizzaDiff, normalizzaMarkdown, segnaleDaDiff } from "../lib/collectors/pagine.ts";
import { config, punteggiCving, trovaCompetitor } from "../lib/config.ts";
import { consentito, parseRobots } from "../lib/http.ts";
import { markdownHtml } from "../lib/markdown.ts";
import { parseCsv } from "../lib/parsing.ts";
import { valuta, type SegnaleValutabile } from "../lib/pipeline/alerts.ts";
import { classificaConRegole } from "../lib/pipeline/regole.ts";
import { componiReport, livelloAttenzione, type SegnaleReport } from "../lib/pipeline/report.ts";
import type { MetricheSettimana } from "../lib/pipeline/metriche.ts";
import { fontiDaConfig } from "../lib/seed.ts";
import { chiaveSegnale, intervalloSettimana, normUrl, settimanaIso, settimanaPrecedente } from "../lib/util.ts";

describe("util", () => {
  it("normalizza gli URL togliendo il tracciamento", () => {
    expect(normUrl("https://www.Example.com/news/?utm_source=x&b=2&a=1#top")).toBe("https://example.com/news?a=1&b=2");
    expect(normUrl("https://example.com/")).toBe("https://example.com/");
    expect(normUrl("non un url")).toBeNull();
  });
  it("calcola le settimane ISO come lo Storico", () => {
    expect(settimanaIso(new Date("2026-11-30T10:00:00Z"))).toBe("2026-W49");
    expect(settimanaIso(new Date("2026-11-29T10:00:00Z"))).toBe("2026-W48");
    expect(settimanaIso(new Date("2027-01-01T10:00:00Z"))).toBe("2026-W53");
    expect(settimanaPrecedente("2027-W01")).toBe("2026-W53");
    const { inizio, fine } = intervalloSettimana("2026-W49");
    expect(inizio.toISOString().slice(0, 10)).toBe("2026-11-30");
    expect(fine.toISOString().slice(0, 10)).toBe("2026-12-06");
  });
  it("produce chiavi stabili", () => {
    const a = chiaveSegnale({ soggetto: "factorial", urlNorm: "https://x.it/a", titolo: "T" });
    expect(a).toBe(chiaveSegnale({ soggetto: "factorial", urlNorm: "https://x.it/a", titolo: "Altro titolo" }));
    expect(a).not.toBe(chiaveSegnale({ soggetto: "personio", urlNorm: "https://x.it/a", titolo: "T" }));
  });
});

describe("parsing", () => {
  it("legge CSV con virgolette e virgole nei campi", () => {
    expect(parseCsv('a,b\n"x, y","di ""lui"""\n')).toEqual([
      ["a", "b"],
      ["x, y", 'di "lui"'],
    ]);
  });
});

describe("config", () => {
  it("riconosce i competitor dal nome restituito dal modello", () => {
    expect(trovaCompetitor("Factorial")?.id).toBe("factorial");
    expect(trovaCompetitor("factorial")?.id).toBe("factorial");
    expect(trovaCompetitor("Inrecruiting")?.id).toBe("inrecruiting");
    expect(trovaCompetitor("Inrecruiting (Zucchetti)")?.id).toBe("inrecruiting");
    expect(trovaCompetitor("TeamSystem HR")?.id).toBe("teamsystem");
    expect(trovaCompetitor("Jet HR")?.id).toBe("jethr");
    expect(trovaCompetitor("WROOM")).toBeNull();
  });
  it("la riga CVing della matrice è ancora da compilare", () => {
    expect(Object.values(punteggiCving()).every((v) => v === null)).toBe(true);
  });
  it("registra le fonti dalla configurazione senza scraping di LinkedIn/Instagram", () => {
    const f = fontiDaConfig();
    expect(f.filter((x) => x.tipo === "linkedin_company" || x.tipo === "instagram").every((x) => !x.attiva)).toBe(true);
    expect(f.find((x) => x.url === "https://factorialhr.com/product-launches")?.attiva).toBe(false);
    expect(f.find((x) => x.url === "https://factorial.it/pricing")?.attiva).toBe(true);
    expect(f.filter((x) => x.tipo === "news_rss" && x.competitor_id === "personio")).toHaveLength(2);
    expect(new Set(f.map((x) => `${x.tipo}|${x.url}`)).size).toBe(f.length);
  });
});

describe("robots.txt", () => {
  const r = parseRobots("User-agent: *\nDisallow: /privato\nAllow: /privato/ok\n\nUser-agent: AltroBot\nDisallow: /");
  it("applica le regole del gruppo *", () => {
    expect(consentito(r, "/pubblico")).toBe(true);
    expect(consentito(r, "/privato/x")).toBe(false);
    expect(consentito(r, "/privato/ok/pagina")).toBe(true);
  });
  it("usa il gruppo specifico del nostro bot se c'è", () => {
    const s = parseRobots("User-agent: *\nDisallow:\n\nUser-agent: CVingCompetitiveIntelligenceBot\nDisallow: /");
    expect(consentito(s, "/qualsiasi")).toBe(false);
  });
});

describe("RSS", () => {
  it("legge un feed Google News e toglie la testata dal titolo", () => {
    const xml = `<?xml version="1.0"?><rss><channel>
      <item><title>Factorial apre in Italia - Il Sole 24 Ore</title><link>https://news.google.com/rss/articles/abc</link>
      <pubDate>Mon, 30 Nov 2026 09:00:00 GMT</pubDate><description>&lt;a href="x"&gt;Factorial&lt;/a&gt; apre</description>
      <source url="https://www.ilsole24ore.com">Il Sole 24 Ore</source></item>
      <item><title>Unico</title><link>https://x.it/1</link></item>
    </channel></rss>`;
    const items = parseRss(xml);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ titolo: "Factorial apre in Italia", fonte: "Il Sole 24 Ore", testo: "Factorial apre" });
    expect(items[0].pubblicato?.toISOString()).toBe("2026-11-30T09:00:00.000Z");
    expect(items[1].pubblicato).toBeNull();
  });
});

describe("regole di alert", () => {
  const base: SegnaleValutabile = {
    competitor_id: "factorial", sezione: "Competitor", tipo: "altro", tema: null, area: null, paese: null,
    lingua_richiesta: null, pertinente: true, rilevanza: 0.8, confidenza: 0.9,
  };
  it("cambio prezzi → critico", () => expect(valuta({ ...base, tipo: "pricing_change" })).toMatchObject({ livello: "critico", regola: "cambio_prezzi" }));
  it("hiring in Italia → critico, anche per lingua richiesta", () => {
    expect(valuta({ ...base, tipo: "hiring", paese: "IT" })).toMatchObject({ regola: "hiring_italia" });
    expect(valuta({ ...base, tipo: "hiring", lingua_richiesta: "Italiano" })).toMatchObject({ regola: "hiring_italia" });
    expect(valuta({ ...base, tipo: "hiring", paese: "ES" })).toMatchObject({ livello: "informativo" });
  });
  it("rilascio AI → importante (area o tema)", () => {
    expect(valuta({ ...base, tipo: "release", area: "AI features" })).toMatchObject({ livello: "importante", regola: "rilascio_ai" });
    expect(valuta({ ...base, tipo: "release", tema: "Recruiting & AI" })).toMatchObject({ regola: "rilascio_ai" });
    expect(valuta({ ...base, tipo: "release", tema: "Training" })).toMatchObject({ livello: "informativo" });
  });
  it("rilascio in area debole: non scatta finché la riga CVing è vuota, scatta con punteggio ≤ 2", () => {
    const s = { ...base, tipo: "release", area: "Payroll / Compensi" };
    expect(valuta(s)).toMatchObject({ livello: "informativo" });
    expect(valuta(s, config.alerts.regole, { "Payroll / Compensi": 1 })).toMatchObject({ livello: "critico", regola: "rilascio_in_area_debole" });
    expect(valuta(s, config.alerts.regole, { "Payroll / Compensi": 3 })).toMatchObject({ livello: "informativo" });
  });
  it("anti-rumore: non pertinente, rilevanza bassa, confidenza bassa", () => {
    expect(valuta({ ...base, tipo: "pricing_change", pertinente: false }).livello).toBe("nessuno");
    expect(valuta({ ...base, tipo: "pricing_change", rilevanza: 0.3 }).livello).toBe("nessuno");
    expect(valuta({ ...base, tipo: "pricing_change", confidenza: 0.4 }).livello).toBe("revisione");
  });
});

describe("pagine", () => {
  it("riconosce un cambio di prezzo nel diff", () => {
    const diff = "--- precedente\n+++ attuale\n@@ -1,2 +1,2 @@\n # Prezzi\n-Piano Base: €5,9 per dipendente\n+Piano Base: €6,5 per dipendente\n";
    const a = analizzaDiff(diff);
    expect(a).toMatchObject({ prezzi_prima: ["€5,9"], prezzi_dopo: ["€6,5"] });
    expect(segnaleDaDiff("pricing_page", a)).toMatchObject({ tipo: "pricing_change" });
    expect(segnaleDaDiff("changelog", a)).toMatchObject({ tipo: "release" });
    const testo = analizzaDiff("--- a\n+++ b\n-Scopri di più\n+Scopri tutto\n");
    expect(segnaleDaDiff("pricing_page", testo)).toMatchObject({ tipo: "altro" });
    expect(segnaleDaDiff("pricing_page", analizzaDiff("--- a\n+++ b\n"))).toBeNull();
  });
  it("ignora il copyright e le righe vuote ripetute", () => {
    expect(normalizzaMarkdown("Piano Pro\n\n\n\n© 2026 Factorial  \nfine  ")).toBe("Piano Pro\n\nfine");
  });
});

describe("classificatore a regole (casi di prompts/classifica-segnale.md)", () => {
  const c = (titolo: string, tipoFonte: string, competitorQuery: string | null = null, testo = "") =>
    classificaConRegole({ titolo, testo, tipoFonte, competitorQuery });
  it("scarta WROOM (e-mobility) e GQ", () => {
    expect(c("E-Mobility: WROOM chiude il primo anno con 800mila € di fatturato", "discovery").pertinente).toBe(false);
    expect(c("Se al party Men of the Year 2026 di GQ Italia si celebra lo stile", "news_rss").pertinente).toBe(false);
  });
  it("Factorial che assume per il mercato italiano è hiring in Italia", () => {
    const r = c("We're #hiring a new Partner Account Manager & Business Development - Italian Market", "linkedin_company", "factorial");
    expect(r).toMatchObject({ pertinente: true, competitor: "factorial", tipo: "hiring", paese: "IT" });
    expect(r.rilevanza).toBeGreaterThanOrEqual(0.8);
    expect(valuta({ ...r, competitor_id: r.competitor })).toMatchObject({ livello: "critico", regola: "hiring_italia" });
  });
  it("lingua italiana richiesta in un annuncio estero", () => {
    expect(c("Factorial busca Account Executive con italiano nativo (Barcelona)", "linkedin_company", "factorial")).toMatchObject({ tipo: "hiring", lingua_richiesta: "italiano" });
  });
  it("l'Analytics Agent di Personio è un rilascio AI", () => {
    const r = c("New in Personio: the Analytics Agent builds reports on request", "linkedin_company", "personio");
    expect(r).toMatchObject({ competitor: "personio", tipo: "release", area: "AI features" });
    expect(r.rilevanza).toBeGreaterThanOrEqual(0.8);
  });
  it("il Black Friday di nCore è una campagna poco rilevante", () => {
    const r = c("Questo Black Friday niente sconti da parte nostra", "linkedin_company", "ncore");
    expect(r).toMatchObject({ tipo: "campagna", competitor: "ncore" });
    expect(r.rilevanza).toBeLessThanOrEqual(0.5);
  });
  it("una news della query di un competitor che non lo cita è scartata", () => {
    expect(c("Il mercato del lavoro a novembre", "news_rss", "personio").pertinente).toBe(false);
  });
  it("una news di tema sull'AI Act è pertinente", () => {
    expect(c("AI Act: nuove regole per la selezione del personale", "news_rss")).toMatchObject({ pertinente: true, sezione: "Tema", tema: "AI Act e lavoro", tipo: "normativa" });
  });
});

describe("report", () => {
  const s = (x: Partial<SegnaleReport>): SegnaleReport => ({
    competitor_id: "factorial", competitor: "Factorial", sezione: "Competitor", tipo: "altro", area: null, tema: null,
    titolo: "T", fonte: "LinkedIn", data_evento: "2026-12-01", link: "https://x.it/1", rilevanza: 0.7, pertinente: true, paese: null, ...x,
  });
  it("livello di attenzione come in prompts/05", () => {
    expect(livelloAttenzione([s({ tipo: "pricing_change" })], false)).toBe("Alto");
    expect(livelloAttenzione([s({ tipo: "hiring", paese: "IT" })], false)).toBe("Alto");
    expect(livelloAttenzione([s({ tipo: "release" })], false)).toBe("Medio");
    expect(livelloAttenzione([s({ tipo: "opinione" })], false)).toBe("Basso");
    expect(livelloAttenzione([], true)).toBe("Alto");
  });
  it("ha le 5 sezioni e una riga per competitor monitorato", () => {
    const m: MetricheSettimana = { settimana: "2026-W49", sov: { factorial: 1 }, sov_media_4w: {}, picchi_sov: [], ai_density: {}, copertura: null, fonti: {}, instagram_var_pct: {}, segnali: { totali: 2, pertinenti: 1, scartati: 1 } };
    const md = componiReport("2026-W49", [s({ titolo: "Factorial | assume" }), s({ pertinente: false, titolo: "WROOM" })], m);
    for (const h of ["Executive Summary", "Tabella competitor", "Pattern emergenti", "Nuovi player", "Azioni raccomandate"]) expect(md).toContain(h);
    for (const n of ["Personio", "Factorial", "TeamSystem HR", "Arca24"]) expect(md).toMatch(new RegExp(`^\\| ${n}`, "m"));
    expect(md).not.toContain("WROOM");
    expect(md).toContain("Factorial / assume"); // il | nel titolo non rompe la tabella
  });
});

describe("markdown sicuro", () => {
  it("non lascia passare HTML o link javascript", () => {
    const h = markdownHtml('Testo <script>alert(1)</script> [x](javascript:alert(1)) [y](https://ok.it)');
    expect(h).not.toContain("<script>");
    expect(h).not.toContain('href="javascript');
    expect(h).toContain('href="https://ok.it"');
  });
});

describe("autenticazione", () => {
  it("bearer per cron e ingest", () => {
    expect(verificaBearer("Bearer abc", "abc")).toBe(true);
    expect(verificaBearer("Bearer abd", "abc")).toBe(false);
    expect(verificaBearer("Bearer ", undefined)).toBe(false);
    expect(confrontoSicuro("a", "ab")).toBe(false);
  });
});
