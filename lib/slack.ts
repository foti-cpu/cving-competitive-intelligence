// Notifiche su Slack tramite Incoming Webhook (canale #ci-alert in config/alerts.yaml).
// Senza SLACK_WEBHOOK_URL gli alert vengono solo registrati e mostrati nella dashboard.
import { config } from "./config.ts";

export async function inviaSlack(testo: string): Promise<string> {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) return "dashboard";
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: testo, unfurl_links: false }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`Slack ha risposto ${r.status}: ${await r.text()}`);
  return String(config.alerts.canali.critico?.slack ?? "slack");
}

/**
 * Menzione dell'owner per tipo di segnale (alerts.yaml → owner). Il ruolo (es. sales_lead)
 * si collega a un utente Slack con la variabile SLACK_OWNER_SALES_LEAD=U012345.
 */
export function menzioneOwner(tipo: string): string | null {
  const ruolo = config.alerts.owner[tipo];
  if (!ruolo) return null;
  const id = process.env[`SLACK_OWNER_${ruolo.toUpperCase()}`];
  return id ? `<@${id}>` : `(owner: ${ruolo})`;
}
