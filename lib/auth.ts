// Accesso alla dashboard: Basic Auth.
// - DASHBOARD_PASSWORD: password comune; il nome utente digitato diventa l'autore di feedback e azioni.
// - DASHBOARD_USERS (opzionale) "anna:pw1,marco:pw2": credenziali per persona, ha la precedenza.
// In produzione, senza nessuna delle due, la dashboard resta chiusa.

export function confrontoSicuro(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}

export function leggiBasic(header: string | null): { utente: string; password: string } | null {
  if (!header?.startsWith("Basic ")) return null;
  try {
    const dec = atob(header.slice(6));
    const i = dec.indexOf(":");
    if (i < 0) return null;
    return { utente: dec.slice(0, i), password: dec.slice(i + 1) };
  } catch {
    return null;
  }
}

export type EsitoAuth = { ok: true; utente: string } | { ok: false; motivo: "non_configurato" | "credenziali" };

export function verificaCredenziali(header: string | null, env: Record<string, string | undefined> = process.env): EsitoAuth {
  const utenti = (env.DASHBOARD_USERS ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const i = x.indexOf(":");
      return { utente: x.slice(0, i), password: x.slice(i + 1) };
    });
  const comune = env.DASHBOARD_PASSWORD;
  if (!utenti.length && !comune) {
    if (env.NODE_ENV !== "production") return { ok: true, utente: "sviluppo" };
    return { ok: false, motivo: "non_configurato" };
  }
  const c = leggiBasic(header);
  if (!c || !c.utente.trim()) return { ok: false, motivo: "credenziali" };
  if (utenti.length) {
    const u = utenti.find((x) => x.utente === c.utente);
    return u && confrontoSicuro(u.password, c.password) ? { ok: true, utente: u.utente } : { ok: false, motivo: "credenziali" };
  }
  return confrontoSicuro(comune!, c.password) ? { ok: true, utente: c.utente.trim() } : { ok: false, motivo: "credenziali" };
}

/** Token Bearer per cron e ingest (confronto a tempo costante). */
export function verificaBearer(header: string | null, atteso: string | undefined): boolean {
  if (!atteso) return false;
  return confrontoSicuro(header ?? "", `Bearer ${atteso}`);
}
