// Test end-to-end su un PostgreSQL vero con un LLM finto.
// Richiede TEST_DATABASE_URL verso un server dove l'utente può creare database, es.:
//   TEST_DATABASE_URL=postgres://postgres@localhost:5433/postgres npm test
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { raccogliNews } from "../lib/collectors/news.ts";
import { raccogliPagine } from "../lib/collectors/pagine.ts";
import { ingerisci, SchemaIngest } from "../lib/ingest.ts";
import type { AnalisiDiff, Classificazione, Llm } from "../lib/llm.ts";
import { inviaDigest } from "../lib/pipeline/alerts.ts";
import { classificaCoda } from "../lib/pipeline/classifica.ts";
import { metricheSettimana } from "../lib/pipeline/metriche.ts";
import { generaReport } from "../lib/pipeline/report.ts";
import { applicaSchema, seed } from "../lib/seed.ts";
import { settimanaIso } from "../lib/util.ts";

const URL_ADMIN = process.env.TEST_DATABASE_URL;
const NOME_DB = `ci_test_${process.pid}`;

// --- LLM finto: decide in base al titolo, come farebbe il prompt sui casi di regressione ---
const chiamate = { classifica: 0, diff: 0, report: 0 };
let reportValido = true;

const finto: Llm = {
  async classifica(i) {
    chiamate.classifica++;
    const t = i.titolo.toLowerCase();
    const base: Classificazione = {
      pertinente: true, motivo_non_pertinente: null, competitor: null, soggetto: null, sezione: "Competitor", tema: null,
      tipo: "altro", area: null, paese: null, lingua_richiesta: null, rilevanza: 0.5, confidenza: 0.9, sentiment: "neutro",
      riassunto: `Riassunto: ${i.titolo}`, impatto_cving: null,
    };
    if (t.includes("wroom")) return { ...base, pertinente: false, motivo_non_pertinente: "e-mobility, non HR", sezione: "Discovery", rilevanza: 0.1 };
    if (t.includes("hiring")) return { ...base, competitor: "factorial", tipo: "hiring", paese: "IT", rilevanza: 0.85, impatto_cving: "Pressione commerciale in Italia" };
    if (t.includes("analytics agent")) return { ...base, competitor: "Personio", tipo: "release", area: "AI features", tema: "Recruiting & AI", rilevanza: 0.9 };
    if (t.includes("partnership")) return { ...base, competitor: "Teamtailor", tipo: "partnership", rilevanza: 0.7 };
    if (t.includes("dubbio")) return { ...base, competitor: "nCore HR", tipo: "campagna", rilevanza: 0.6, confidenza: 0.4 };
    if (t.includes("startup")) return { ...base, sezione: "Discovery", soggetto: "NuovaHR", rilevanza: 0.6 }; // sotto soglia 0.7 discovery
    if (t.includes("ai act")) return { ...base, sezione: "Tema", tema: "AI Act e lavoro", tipo: "normativa", rilevanza: 0.8 };
    return base;
  },
  async analizzaDiff(i): Promise<AnalisiDiff> {
    chiamate.diff++;
    const prezzo = i.diff_md.includes("6,5");
    return {
      cambio_rilevante: prezzo, tipo: prezzo ? "pricing_change" : "nessuno",
      cambiamenti: prezzo ? [{ cosa: "Prezzo base", prima: "€5,9", dopo: "€6,5", area: null }] : [],
      titolo: "Factorial alza il prezzo base", riassunto: "Prezzo base da €5,9 a €6,5.", impatto_cving: "Argomento per Sales.",
      rilevanza: 0.95, confidenza: 0.9,
    };
  },
  async generaReport(msg) {
    chiamate.report++;
    const link = msg.match(/"link":"(https?:[^"]+)"/)?.[1] ?? "";
    const righe = ["Personio", "Factorial", "TeamSystem HR", "Inrecruiting", "Teamtailor", "nCore HR", "Altamira HRM", "StepsConnect", "Arca24"]
      .map((n) => `| ${n} | Nessuna novità | – | – | Basso |`);
    return [
      "## 1. Executive Summary",
      `- Factorial cerca personale per l'Italia (LinkedIn, ${link})`,
      "## 2. Tabella competitor",
      "| Competitor | Novità | Partnership | Prodotto | Attenzione |",
      "|---|---|---|---|---|",
      ...righe,
      "## 3. Pattern emergenti e insight strategici",
      "## 4. Nuovi player emersi",
      "Nessun nuovo player pertinente",
      "## 5. Azioni raccomandate per Product e Sales",
      reportValido ? "" : "Vedi https://link-inventato.example/x",
    ].join("\n");
  },
};

// --- Server HTTP locale: pagina prezzi e feed RSS ---
let server: Server;
let base = "";
let prezzo = "€5,9";
const rss = () => `<?xml version="1.0"?><rss><channel>
  <item><title>AI Act: nuove regole per la selezione - Il Sole 24 Ore</title><link>${base}/news/ai-act?utm_source=rss</link>
  <pubDate>${new Date().toUTCString()}</pubDate><source url="https://ilsole24ore.com">Il Sole 24 Ore</source></item>
  <item><title>Notizia vecchia</title><link>${base}/news/vecchia</link><pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate></item>
</channel></rss>`;

let sql: postgres.Sql;
let admin: postgres.Sql;

beforeAll(async () => {
  if (!URL_ADMIN) return;
  server = createServer((req, res) => {
    if (req.url === "/robots.txt") return res.end("User-agent: *\nDisallow: /vietato");
    if (req.url?.startsWith("/rss")) return res.end(rss());
    if (req.url === "/prezzi") return res.end(`<html><body><main><h1>Prezzi</h1><p>Piano Base: ${prezzo} per dipendente al mese, fatturazione annuale.</p></main><footer>© 2026</footer></body></html>`);
    res.statusCode = 404;
    res.end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  admin = postgres(URL_ADMIN, { onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${NOME_DB}`);
  await admin.unsafe(`create database ${NOME_DB}`);
  const u = new URL(URL_ADMIN);
  u.pathname = `/${NOME_DB}`;
  sql = postgres(u.toString(), { onnotice: () => {}, prepare: false, transform: { undefined: null } });
});

afterAll(async () => {
  if (!URL_ADMIN) return;
  await sql?.end();
  await admin.unsafe(`drop database if exists ${NOME_DB}`);
  await admin.end();
  server?.close();
});

describe.skipIf(!URL_ADMIN)("pipeline completa", () => {
  it("crea lo schema e allinea la configurazione (idempotente)", async () => {
    expect(await applicaSchema(sql, readFileSync("schema/schema.sql", "utf8"))).toBe(true);
    expect(await applicaSchema(sql, readFileSync("schema/schema.sql", "utf8"))).toBe(false);
    const r = await seed(sql);
    await seed(sql);
    const [{ n }] = await sql`select count(*)::int as n from sources`;
    expect(n).toBe(r.fonti);
    // Le fonti reali non devono partire nei test: le disattivo e registro quelle locali.
    await sql`update sources set attiva = false`;
    await sql`insert into sources (competitor_id, tipo, url, cron, strumento) values
      ('factorial', 'pricing_page', ${`${base}/prezzi`}, '0 6 * * *', 'http'),
      (null, 'news_rss', ${`${base}/rss`}, '0 */6 * * *', 'http_rss'),
      ('personio', 'pricing_page', ${`${base}/vietato`}, '0 6 * * *', 'http')`;
  });

  it("riceve post e follower da /api/ingest", async () => {
    const dati = SchemaIngest.parse({
      items: [
        { tipo_fonte: "linkedin_company", competitor: "Factorial", url: "https://linkedin.com/posts/1", titolo: "We're #hiring Partner Account Manager - Italian Market", data: new Date().toISOString(), fonte: "LinkedIn" },
        { tipo_fonte: "linkedin_company", competitor: "personio", url: "https://linkedin.com/posts/2", titolo: "New in Personio: the Analytics Agent", fonte: "LinkedIn" },
        { tipo_fonte: "linkedin_company", competitor: "teamtailor", url: "https://linkedin.com/posts/3", titolo: "Partnership con un job board", fonte: "LinkedIn" },
        { tipo_fonte: "linkedin_company", competitor: "ncore", url: "https://linkedin.com/posts/4", titolo: "Post dubbio sul Black Friday", fonte: "LinkedIn" },
        { tipo_fonte: "discovery", url: "https://news.example/wroom", titolo: "E-Mobility: WROOM chiude il primo anno" },
        { tipo_fonte: "discovery", url: "https://news.example/startup", titolo: "Una startup HR raccoglie un round" },
        { tipo_fonte: "linkedin_company", competitor: "Sconosciuto Srl", url: "https://linkedin.com/posts/5", titolo: "Post qualsiasi" },
        { tipo_fonte: "linkedin_company", competitor: "factorial", url: "https://linkedin.com/posts/1?utm_source=x", titolo: "Duplicato" },
      ],
      follower: [{ competitor: "factorial", canale: "instagram", profilo: "factorial", settimana: settimanaIso(new Date()), follower: 1000 }],
    });
    const r = await ingerisci(sql, dati);
    expect(r).toMatchObject({ nuovi: 7, duplicati: 1, follower: 1, competitor_sconosciuti: ["Sconosciuto Srl"] });
  });

  it("raccoglie il feed RSS, ignora gli articoli vecchi e deduplica", async () => {
    const r1 = await raccogliNews(sql, { tipi: ["news_rss"], scadenza: Date.now() + 60000 });
    expect(r1).toMatchObject({ fonti: 1, nuovi: 1, errori: [] });
    const r2 = await raccogliNews(sql, { tipi: ["news_rss"], scadenza: Date.now() + 60000 });
    expect(r2.nuovi).toBe(0);
    const [it] = await sql`select url_norm, payload from raw_items where titolo like 'AI Act%'`;
    expect(it.url_norm).not.toContain("utm_source");
    expect(it.payload.fonte).toBe("Il Sole 24 Ore");
  });

  it("classifica la coda, scarta il rumore e manda subito gli alert critici", async () => {
    const r = await classificaCoda(sql, finto, { scadenza: Date.now() + 60000 });
    expect(r).toMatchObject({ classificati: 8, errori: 0, inCoda: 0 });
    const segnali = await sql`select titolo, competitor_id, pertinente, sezione, tipo from signals order by id`;
    const per = (t: string) => segnali.find((s) => s.titolo.includes(t))!;
    expect(per("WROOM")).toMatchObject({ pertinente: false });
    expect(per("startup")).toMatchObject({ pertinente: false, sezione: "Discovery" }); // soglia discovery 0.7
    expect(per("Analytics Agent")).toMatchObject({ competitor_id: "personio", tipo: "release", pertinente: true });
    expect(per("AI Act")).toMatchObject({ competitor_id: null, sezione: "Tema", pertinente: true });
    const [scarto] = await sql`select stato, motivo_scarto from raw_items where titolo like '%WROOM%'`;
    expect(scarto).toMatchObject({ stato: "scartato", motivo_scarto: "e-mobility, non HR" });
    const alert = await sql`select a.regola, a.livello, a.canale from alerts a`;
    expect(alert).toEqual([{ regola: "hiring_italia", livello: "critico", canale: "dashboard" }]);
  });

  it("rileva il cambio di prezzo, salva il diff e crea un alert critico", async () => {
    const primo = await raccogliPagine(sql, finto, { tipi: ["pricing_page"], scadenza: Date.now() + 60000 });
    expect(primo.cambiate).toBe(1);
    expect(primo.errori.some((e) => e.includes("robots.txt"))).toBe(true); // /vietato bloccato da robots.txt
    const stesso = await raccogliPagine(sql, finto, { tipi: ["pricing_page"], scadenza: Date.now() + 60000 });
    expect(stesso.cambiate).toBe(0);
    expect(chiamate.diff).toBe(0);

    prezzo = "€6,5";
    await raccogliPagine(sql, finto, { tipi: ["pricing_page"], scadenza: Date.now() + 60000 });
    expect(chiamate.diff).toBe(1);
    const [snap] = await sql`select diff_md, analisi from page_snapshots where analisi is not null`;
    expect(snap.diff_md).toContain("+Piano Base: €6,5");
    expect(snap.analisi.cambiamenti[0]).toMatchObject({ prima: "€5,9", dopo: "€6,5" });
    const [s] = await sql`select id, tipo, competitor_id, source_type from signals where tipo = 'pricing_change'`;
    expect(s).toMatchObject({ competitor_id: "factorial", source_type: "pricing_page" });
    const [a] = await sql`select regola from alerts where signal_id = ${s.id}`;
    expect(a.regola).toBe("cambio_prezzi");
  });

  it("il digest invia gli importanti una sola volta, non i segnali da revisionare", async () => {
    const r = await inviaDigest(sql);
    expect(r.inviati).toBe(3); // rilascio AI Personio, partnership Teamtailor, normativa AI Act
    expect((await inviaDigest(sql)).inviati).toBe(0);
    const [dubbio] = await sql`select count(*)::int as n from alerts a join signals s on s.id = a.signal_id where s.titolo like '%dubbio%'`;
    expect(dubbio.n).toBe(0);
  });

  it("calcola le metriche con la AI Density corretta", async () => {
    const m = await metricheSettimana(sql, settimanaIso(new Date()));
    expect(m.ai_density.personio).toBe(1);
    expect(m.ai_density.factorial).toBe(0);
    expect(m.copertura?.competitor_monitorati).toBe(9);
    expect(Object.values(m.sov).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 2);
  });

  it("genera il report e lo marca da revisionare se inventa link", async () => {
    const settimana = settimanaIso(new Date());
    const ok = await generaReport(sql, finto, settimana);
    expect(ok.stato).toBe("ok");
    expect(chiamate.report).toBe(1);
    reportValido = false;
    const ko = await generaReport(sql, finto, settimana);
    expect(ko.stato).toBe("da_revisionare");
    expect(ko.verifiche.link_inventati).toEqual(["https://link-inventato.example/x"]);
    expect(chiamate.report).toBe(3); // un solo nuovo tentativo
    const [r] = await sql`select stato from weekly_reports where settimana = ${settimana}`;
    expect(r.stato).toBe("da_revisionare");
  });
});
