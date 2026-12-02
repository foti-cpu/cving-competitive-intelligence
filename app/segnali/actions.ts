"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db.ts";

const REPARTI = ["Sales", "Marketing", "Product", "Operations", "Management"];
const STATI = ["proposta", "in_corso", "fatta", "scartata"];

/** Nome scritto nel modulo (la dashboard non ha login). */
function utente(formData: FormData): string {
  return String(formData.get("nome") ?? "").trim().slice(0, 80) || "anonimo";
}

export async function registraFeedback(formData: FormData) {
  const id = Number(formData.get("signal_id"));
  const pertinente = formData.get("pertinente") === "1";
  const nota = String(formData.get("nota") ?? "").slice(0, 1000) || null;
  if (!Number.isInteger(id)) return;
  await db()`
    insert into signal_feedback (signal_id, utente, pertinente, nota) values (${id}, ${utente(formData)}, ${pertinente}, ${nota})
    on conflict (signal_id, utente) do update set pertinente = excluded.pertinente, nota = excluded.nota, created_at = now()`;
  revalidatePath(`/segnali/${id}`);
}

export async function prendiInCarico(formData: FormData) {
  const id = Number(formData.get("signal_id"));
  const reparto = String(formData.get("reparto"));
  const descrizione = String(formData.get("descrizione") ?? "").trim().slice(0, 2000);
  if (!Number.isInteger(id) || !REPARTI.includes(reparto) || !descrizione) return;
  const sql = db();
  const [alert] = await sql`select id from alerts where signal_id = ${id} order by sent_at desc limit 1`;
  await sql`
    insert into actions (signal_id, alert_id, reparto, descrizione, owner, stato)
    values (${id}, ${alert?.id ?? null}, ${reparto}, ${descrizione}, ${utente(formData)}, 'in_corso')`;
  revalidatePath(`/segnali/${id}`);
  revalidatePath("/azioni");
}

export async function aggiornaAzione(formData: FormData) {
  const id = Number(formData.get("action_id"));
  const stato = String(formData.get("stato"));
  if (!Number.isInteger(id) || !STATI.includes(stato)) return;
  await db()`update actions set stato = ${stato}, updated_at = now() where id = ${id}`;
  revalidatePath("/azioni");
}
