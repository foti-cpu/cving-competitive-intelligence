// Token Bearer per i cron di Vercel (CRON_SECRET) e per /api/ingest (INGEST_TOKEN).

export function confrontoSicuro(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}

/** Confronto a tempo costante con "Bearer <atteso>"; senza token configurato rifiuta sempre. */
export function verificaBearer(header: string | null, atteso: string | undefined): boolean {
  if (!atteso) return false;
  return confrontoSicuro(header ?? "", `Bearer ${atteso}`);
}
