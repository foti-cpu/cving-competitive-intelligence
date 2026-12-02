import { describe, expect, it } from "vitest";
import { confrontoSicuro, verificaBearer, verificaCredenziali } from "../lib/auth.ts";
import { parseRss } from "../lib/collectors/news.ts";
import { normalizzaMarkdown, tipoSegnaleDaDiff } from "../lib/collectors/pagine.ts";
import { config, punteggiCving, trovaCompetitor } from "../lib/config.ts";
import { consentito, parseRobots } from "../lib/http.ts";
import { markdownHtml } from "../lib/markdown.ts";
import { compila, estraiPrompt, parseCsv } from "../lib/parsing.ts";
import { valuta, type SegnaleValutabile } from "../lib/pipeline/alerts.ts";
import { verificaReport } from "../lib/pipeline/report.ts";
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
  it("estrae i prompt dai file in prompts/", () => {
    for (const k of ["classifica", "riassunto", "report"] as const) {
      expect(config.prompts[k].system.length).toBeGreaterThan(200);
      expect(config.prompts[k].user).toMatch(/\{\{/);
    }
    expect(() => estraiPrompt("# niente")).toThrow();
  });
  it("compila i template e segnala i segnaposto mancanti", () => {
    expect(compila("Ciao {{nome}}\n# commento\nfine", { nome: "CVing" })).toBe("Ciao CVing\nfine");
    expect(() => compila("{{manca}}", {})).toThrow(/manca/);
  });
  it("compila tutti i template reali con i valori che passa l'app", () => {
    const c = compila(config.prompts.classifica.user, {
      fonte: "f", source_type: "news_rss", data: "2026-12-01", competitor_query: "Factorial", url: "u", titolo: "t", testo_troncato_a_3000_caratteri: "x",
    });
    expect(c).not.toMatch(/\{\{/);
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
  it("mappa il tipo del diff sui tipi dei segnali", () => {
    const a = { cambio_rilevante: true, cambiamenti: [], titolo: "", riassunto: "", impatto_cving: "", rilevanza: 1, confidenza: 1 };
    expect(tipoSegnaleDaDiff({ ...a, tipo: "documentazione" })).toBe("altro");
    expect(tipoSegnaleDaDiff({ ...a, tipo: "pricing_change" })).toBe("pricing_change");
    expect(tipoSegnaleDaDiff({ ...a, tipo: "nessuno" })).toBeNull();
    expect(tipoSegnaleDaDiff({ ...a, tipo: "release", cambio_rilevante: false })).toBeNull();
  });
  it("ignora il copyright e le righe vuote ripetute", () => {
    expect(normalizzaMarkdown("Piano Pro\n\n\n\n© 2026 Factorial  \nfine  ")).toBe("Piano Pro\n\nfine");
  });
});

describe("verifiche del report", () => {
  const md = `## 1. Executive Summary
- uno (https://a.it/1)
- due

## 2. Tabella competitor
| Competitor | Novità |
|---|---|
| Personio | x |
| Inrecruiting (Zucchetti) | y |

## 3. Pattern emergenti e insight strategici
## 4. Nuovi player emersi
## 5. Azioni raccomandate per Product e Sales`;
  it("passa quando tutto è a posto", () => {
    expect(verificaReport(md, ["Personio", "Inrecruiting (Zucchetti)"], new Set(["https://a.it/1"])).ok).toBe(true);
  });
  it("trova link inventati e competitor mancanti", () => {
    const v = verificaReport(md, ["Personio", "Factorial"], new Set());
    expect(v.ok).toBe(false);
    expect(v.link_inventati).toEqual(["https://a.it/1"]);
    expect(v.competitor_mancanti).toEqual(["Factorial"]);
  });
  it("rifiuta più di 5 bullet nell'Executive Summary", () => {
    const lungo = md.replace("- due", "- 2\n- 3\n- 4\n- 5\n- 6");
    expect(verificaReport(lungo, ["Personio"], new Set(["https://a.it/1"])).executive_summary_max_5).toBe(false);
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
  const basic = (u: string, p: string) => `Basic ${btoa(`${u}:${p}`)}`;
  it("password comune: il nome utente firma le azioni", () => {
    const env = { DASHBOARD_PASSWORD: "segreta", NODE_ENV: "production" };
    expect(verificaCredenziali(basic("anna", "segreta"), env)).toEqual({ ok: true, utente: "anna" });
    expect(verificaCredenziali(basic("anna", "sbagliata"), env)).toMatchObject({ ok: false });
    expect(verificaCredenziali(null, env)).toMatchObject({ ok: false });
  });
  it("utenti per persona", () => {
    const env = { DASHBOARD_USERS: "anna:pw1,marco:pw2", NODE_ENV: "production" };
    expect(verificaCredenziali(basic("marco", "pw2"), env)).toEqual({ ok: true, utente: "marco" });
    expect(verificaCredenziali(basic("marco", "pw1"), env)).toMatchObject({ ok: false });
  });
  it("in produzione senza password la dashboard resta chiusa", () => {
    expect(verificaCredenziali(null, { NODE_ENV: "production" })).toEqual({ ok: false, motivo: "non_configurato" });
  });
  it("bearer per cron e ingest", () => {
    expect(verificaBearer("Bearer abc", "abc")).toBe(true);
    expect(verificaBearer("Bearer abd", "abc")).toBe(false);
    expect(verificaBearer("Bearer ", undefined)).toBe(false);
    expect(confrontoSicuro("a", "ab")).toBe(false);
  });
});
