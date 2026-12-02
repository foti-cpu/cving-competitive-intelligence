import type postgres from "postgres";

export interface Fonte {
  id: string;
  competitor_id: string | null;
  tipo: string;
  url: string;
  strumento: string;
}

/** Esegue un collector su una fonte registrando l'esito in collector_runs. */
export async function conRun(
  sql: postgres.Sql,
  fonte: Fonte,
  fn: (runId: number) => Promise<number>,
): Promise<{ esito: "ok" | "errore"; items: number; errore?: string }> {
  const [run] = await sql`insert into collector_runs (source_id) values (${fonte.id}) returning id`;
  const runId = Number(run.id);
  try {
    const items = await fn(runId);
    await sql`update collector_runs set finished_at = now(), esito = 'ok', items = ${items} where id = ${runId}`;
    return { esito: "ok", items };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await sql`update collector_runs set finished_at = now(), esito = 'errore', errore = ${msg.slice(0, 2000)} where id = ${runId}`;
    return { esito: "errore", items: 0, errore: msg };
  }
}

export async function fontiAttive(sql: postgres.Sql, tipi: string[]): Promise<Fonte[]> {
  return sql<Fonte[]>`
    select id, competitor_id, tipo, url, strumento from sources
    where attiva and tipo in ${sql(tipi)}
    order by tipo, competitor_id nulls last, url`;
}
