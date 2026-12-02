import { NextResponse, type NextRequest } from "next/server";
import { verificaCredenziali } from "./lib/auth.ts";

// I dati competitivi sono riservati: tutta la dashboard richiede credenziali.
// /api/cron e /api/ingest hanno un proprio token Bearer e sono esclusi dal matcher.
export function proxy(req: NextRequest) {
  const e = verificaCredenziali(req.headers.get("authorization"));
  if (e.ok) {
    const h = new Headers(req.headers);
    h.set("x-utente", e.utente);
    return NextResponse.next({ request: { headers: h } });
  }
  if (e.motivo === "non_configurato")
    return new NextResponse("Dashboard chiusa: impostare DASHBOARD_PASSWORD (o DASHBOARD_USERS) nelle variabili d'ambiente.", { status: 503 });
  return new NextResponse("Accesso riservato", {
    status: 401,
    headers: { "www-authenticate": 'Basic realm="CVing CI", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!api/cron|api/ingest|_next/static|_next/image|favicon.ico).*)"],
};
