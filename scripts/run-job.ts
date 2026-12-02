// Uso: npm run job -- <news|pagine|classifica|digest|report|foglio> [--settimanale] [--settimana 2026-W49]
import { chiudiDb } from "../lib/db.ts";
import { eseguiJob, isJob, JOBS } from "../lib/jobs.ts";

const [nome, ...resto] = process.argv.slice(2);
if (!nome || !isJob(nome)) {
  console.error(`Job sconosciuto. Disponibili: ${JOBS.join(", ")}`);
  process.exit(1);
}
const i = resto.indexOf("--settimana");
try {
  const r = await eseguiJob(nome, { forzaSettimanale: resto.includes("--settimanale"), settimana: i >= 0 ? resto[i + 1] : undefined });
  console.log(JSON.stringify(r, null, 2));
} finally {
  await chiudiDb();
}
