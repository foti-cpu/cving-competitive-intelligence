// Chiamato dai cron di Vercel (vercel.json). Vercel invia "Authorization: Bearer $CRON_SECRET".
import { verificaBearer } from "@/lib/auth.ts";
import { eseguiJob, isJob } from "@/lib/jobs.ts";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ job: string }> }) {
  if (!verificaBearer(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ errore: "non autorizzato" }, { status: 401 });
  }
  const { job } = await params;
  if (!isJob(job)) return Response.json({ errore: `job sconosciuto: ${job}` }, { status: 404 });
  try {
    return Response.json({ job, esito: await eseguiJob(job) });
  } catch (e) {
    console.error(`Job ${job} fallito:`, e);
    return Response.json({ job, errore: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
