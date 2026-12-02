// Uso: DATABASE_URL=... npm run db:setup
import { readFileSync } from "node:fs";
import { db, chiudiDb } from "../lib/db.ts";
import { applicaSchema, seed } from "../lib/seed.ts";

const sql = db();
try {
  const creato = await applicaSchema(sql, readFileSync("schema/schema.sql", "utf8"));
  console.log(creato ? "Schema creato." : "Schema già presente: non modificato.");
  const r = await seed(sql);
  console.log(`Allineati ${r.competitor} competitor e ${r.fonti} fonti (${r.disattivate} disattivate: LinkedIn/Instagram via ingest, URL da verificare).`);
} finally {
  await chiudiDb();
}
