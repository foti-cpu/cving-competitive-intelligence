import postgres from "postgres";

let istanza: postgres.Sql | null = null;

/**
 * Connessione condivisa. Funziona con qualsiasi PostgreSQL 14+ (Neon, Supabase, locale).
 * `prepare: false` per compatibilità con i pooler in modalità transaction (Neon pooled, Supavisor).
 */
export function db(): postgres.Sql {
  if (istanza) return istanza;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL non impostata");
  const locale = /@(localhost|127\.0\.0\.1)[:/]|host=\//.test(url) || url.includes("%2F");
  istanza = postgres(url, {
    prepare: false,
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    idle_timeout: 20,
    connect_timeout: 15,
    ssl: locale || /sslmode=disable/.test(url) ? false : "require",
    onnotice: () => {},
    transform: { undefined: null },
  });
  return istanza;
}

export async function chiudiDb() {
  if (istanza) {
    await istanza.end({ timeout: 5 });
    istanza = null;
  }
}

export function haDb(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
