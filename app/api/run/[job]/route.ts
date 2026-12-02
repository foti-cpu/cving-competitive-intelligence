// Esecuzione manuale dalla pagina Stato (protetta dalla Basic Auth di proxy.ts).
import { eseguiJob, isJob } from "@/lib/jobs.ts";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ job: string }> }) {
  const { job } = await params;
  if (!isJob(job)) return Response.json({ errore: `job sconosciuto: ${job}` }, { status: 404 });
  const url = new URL(req.url);
  try {
    const esito = await eseguiJob(job, {
      forzaSettimanale: url.searchParams.get("settimanale") === "1",
      settimana: url.searchParams.get("settimana") ?? undefined,
    });
    return Response.json({ job, esito });
  } catch (e) {
    return Response.json({ job, errore: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
