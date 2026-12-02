// Riscrittura del Google Sheet "Competitors 2026" (docs/04 §4): il foglio resta la vista per i reparti.
// Attiva solo con GOOGLE_SERVICE_ACCOUNT_JSON e GOOGLE_SHEET_ID; il foglio va condiviso con l'email del
// service account come Editor.
// - "Storico Intelligence": solo append, colonne invariate, così la dashboard già collegata continua a funzionare.
// - "Segnali" e "Weekly Highlights": riscritte ogni settimana.
import { JWT } from "google-auth-library";
import type postgres from "postgres";

const API = "https://sheets.googleapis.com/v4/spreadsheets";
export const COLONNE_STORICO = ["Settimana", "Sezione", "Soggetto", "Data", "Titolo", "Fonte", "Link", "Chiave"];
const SCHEDA_STORICO = process.env.GOOGLE_SHEET_TAB_STORICO || "Storico Intelligence";

export function haFoglio(): boolean {
  return Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_SHEET_ID);
}

async function token(): Promise<string> {
  const cred = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON!);
  const jwt = new JWT({ email: cred.client_email, key: cred.private_key, scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  const t = await jwt.getAccessToken();
  if (!t.token) throw new Error("Google: token non ottenuto");
  return t.token;
}

async function chiama(tk: string, percorso: string, metodo = "GET", corpo?: unknown) {
  const r = await fetch(`${API}/${process.env.GOOGLE_SHEET_ID}${percorso}`, {
    method: metodo,
    headers: { authorization: `Bearer ${tk}`, "content-type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`Google Sheets ${r.status}: ${(await r.text()).slice(0, 500)}`);
  return r.json();
}

const intervallo = (scheda: string, celle: string) => encodeURIComponent(`'${scheda.replace(/'/g, "''")}'!${celle}`);

async function assicuraSchede(tk: string, nomi: string[]) {
  const meta = await chiama(tk, "?fields=sheets.properties.title");
  const esistenti = new Set((meta.sheets ?? []).map((s: { properties: { title: string } }) => s.properties.title));
  const mancanti = nomi.filter((n) => !esistenti.has(n));
  if (mancanti.length)
    await chiama(tk, ":batchUpdate", "POST", { requests: mancanti.map((title) => ({ addSheet: { properties: { title } } })) });
}

async function riscrivi(tk: string, scheda: string, valori: (string | number | null)[][]) {
  await chiama(tk, `/values/${intervallo(scheda, "A:Z")}:clear`, "POST", {});
  await chiama(tk, `/values/${intervallo(scheda, "A1")}?valueInputOption=RAW`, "PUT", { values: valori });
}

export async function aggiornaFoglio(sql: postgres.Sql, settimana: string): Promise<{ storico: number; segnali: number; report: boolean }> {
  const tk = await token();
  await assicuraSchede(tk, [SCHEDA_STORICO, "Segnali", "Weekly Highlights"]);

  // Storico: append dei segnali pertinenti non ancora esportati, in ordine cronologico.
  const nuovi = await sql`
    select s.id::int as id, s.settimana, s.sezione, coalesce(c.nome, s.soggetto, s.tema) as soggetto, s.data_evento,
           s.titolo, s.fonte, s.link, s.chiave
    from signals s left join competitors c on c.id = s.competitor_id
    where s.pertinente and s.esportato_at is null
    order by s.data_evento nulls last, s.id`;
  if (nuovi.length) {
    await chiama(tk, `/values/${intervallo(SCHEDA_STORICO, "A:H")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, "POST", {
      values: nuovi.map((r) => [r.settimana, r.sezione, r.soggetto, r.data_evento ? new Date(r.data_evento).toISOString().slice(0, 10) : "", r.titolo, r.fonte, r.link, r.chiave]),
    });
    await sql`update signals set esportato_at = now() where id in ${sql(nuovi.map((r) => r.id))}`;
  }

  // Segnali della settimana.
  const sett = await sql`
    select coalesce(c.nome, s.soggetto) as competitor, s.sezione, s.tipo, s.area, s.tema, s.rilevanza::float as rilevanza,
           s.riassunto, s.impatto_cving, s.fonte, s.link, s.data_evento
    from signals s left join competitors c on c.id = s.competitor_id
    where s.settimana = ${settimana} and s.pertinente
    order by s.rilevanza desc nulls last`;
  await riscrivi(tk, "Segnali", [
    ["Settimana", "Competitor/Soggetto", "Sezione", "Tipo", "Area", "Tema", "Rilevanza", "Riassunto (generato automaticamente)", "Impatto CVing (generato automaticamente)", "Fonte", "Link", "Data"],
    ...sett.map((r) => [settimana, r.competitor, r.sezione, r.tipo, r.area, r.tema, r.rilevanza, r.riassunto, r.impatto_cving, r.fonte, r.link, r.data_evento ? new Date(r.data_evento).toISOString().slice(0, 10) : ""]),
  ]);

  // Weekly Highlights: una riga per riga di markdown, con l'avviso che è generato automaticamente.
  const [rep] = await sql`select contenuto_md, stato from weekly_reports where settimana = ${settimana}`;
  if (rep) {
    await riscrivi(tk, "Weekly Highlights", [
      [`Report ${settimana} — generato automaticamente${rep.stato === "da_revisionare" ? " — DA REVISIONARE" : ""}`],
      ...String(rep.contenuto_md).split("\n").map((r) => [r]),
    ]);
  }
  return { storico: nuovi.length, segnali: sett.length, report: Boolean(rep) };
}
