// POST /api/ingest con "Authorization: Bearer $INGEST_TOKEN". Formato in docs/08-app-vercel.md.
import { verificaBearer } from "@/lib/auth.ts";
import { db } from "@/lib/db.ts";
import { ingerisci, SchemaIngest } from "@/lib/ingest.ts";
import { preparaDb } from "@/lib/seed.ts";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!verificaBearer(req.headers.get("authorization"), process.env.INGEST_TOKEN)) {
    return Response.json({ errore: "non autorizzato" }, { status: 401 });
  }
  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return Response.json({ errore: "JSON non valido" }, { status: 400 });
  }
  const p = SchemaIngest.safeParse(corpo);
  if (!p.success) return Response.json({ errore: "formato non valido", dettagli: p.error.issues }, { status: 400 });
  const sql = db();
  await preparaDb(sql);
  return Response.json(await ingerisci(sql, p.data));
}
