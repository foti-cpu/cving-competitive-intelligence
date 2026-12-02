# 08 — App su Vercel (fase 1 del sistema di monitoring)

Implementazione della fase 1 di `docs/04-sistema-monitoring.md` §7: Postgres + raccolta automatica + classificatore + alert + report + riscrittura del foglio. È un'app Next.js che gira su Vercel. Al posto di n8n ci sono i cron di Vercel, perché raccolta, classificazione e report stanno nello stesso codice e nello stesso deploy.

## Cosa fa

| Pezzo | Dove | Note |
|---|---|---|
| Raccolta news | `lib/collectors/news.ts` | Feed RSS (Google News e feed diretti), articoli fino a 14 giorni, deduplica per URL normalizzato |
| Pagine prezzi, changelog, help center AI, eventi | `lib/collectors/pagine.ts` | Snapshot in markdown (Firecrawl se configurato), diff, analisi con `prompts/riassunto-novita.md` |
| LinkedIn e Instagram | `POST /api/ingest` | Nessuno scraping: il flusso attuale invia i post e i follower all'app (formato sotto) |
| Classificazione | `lib/pipeline/classifica.ts` | `prompts/classifica-segnale.md`; scarta il rumore (WROOM, GQ, …) e applica le soglie di `sources.yaml` |
| Alert | `lib/pipeline/alerts.ts` | Regole di `config/alerts.yaml`: i critici partono subito su Slack, gli importanti nel digest delle 17:00 |
| Report | `lib/pipeline/report.ts` | `prompts/05-report-settimanale.md` con le 4 verifiche automatiche, un nuovo tentativo, poi "da revisionare" |
| Foglio Google | `lib/pipeline/foglio.ts` | Append allo "Storico Intelligence" (colonne invariate), riscrittura di "Segnali" e "Weekly Highlights" |
| Dashboard | `app/` | Panoramica (SoV, AI Density, copertura), segnali con feedback e "Prendo in carico", report, azioni, matrice, stato |

Tutti i prompt, le regole e le fonti vengono letti da `prompts/` e `config/` in fase di build (`scripts/build-config.ts`): per cambiare una regola basta modificare il file YAML e ridistribuire.

## Messa in linea su Vercel

1. **Database.** Creare un PostgreSQL in regione UE: Neon dal Vercel Marketplace (regione Frankfurt) oppure Supabase (regione eu-central). Su Neon usare l'URL *pooled*.
2. **Schema e fonti.** Dal proprio computer, con l'URL del database:
   ```bash
   DATABASE_URL="postgres://..." npm run db:setup
   ```
   Il comando è idempotente: va rilanciato dopo ogni modifica a `config/competitors.yaml` o `config/sources.yaml`.
3. **Progetto Vercel.** Importare il repository `cving-competitive-intelligence` (framework Next.js, nessuna impostazione da cambiare). `vercel.json` imposta la regione `fra1` e i cron.
4. **Variabili d'ambiente** (Project → Settings → Environment Variables). L'elenco completo è in `.env.example`. Il minimo è `DATABASE_URL`, `ANTHROPIC_API_KEY`, `CRON_SECRET` e `DASHBOARD_PASSWORD`. Poi `APP_URL`, `SLACK_WEBHOOK_URL` e `INGEST_TOKEN`.
5. **Primo giro.** Aprire `/stato`, controllare la configurazione e premere `pagine` (crea il primo snapshot di ogni pagina) e `news`.

### Orari dei cron (UTC, `vercel.json`)

| Job | Cron | Ora di Roma (inverno / estate) |
|---|---|---|
| `news` | `0 4 * * *` | 05:00 / 06:00 |
| `pagine` | `0 5 * * *` | 06:00 / 07:00 |
| `classifica` | `30 5 * * *` | 06:30 / 07:30 |
| `report` (lunedì) | `30 5 * * 1` | 06:30 / 07:30 |
| `digest` | `0 16 * * *` | 17:00 / 18:00 |

Sono tutti giornalieri, così funzionano anche sul piano Hobby. Sul piano Pro si può portare `news` a `0 */6 * * *` e `classifica` a ogni ora, come prevede `sources.yaml`. Discovery, help center AI ed eventi girano solo il lunedì, dentro i job `news` e `pagine`.

## Formato di `/api/ingest`

```bash
curl -X POST "$APP_URL/api/ingest" \
  -H "Authorization: Bearer $INGEST_TOKEN" -H "Content-Type: application/json" \
  -d '{
    "items": [
      {"tipo_fonte": "linkedin_company", "competitor": "factorial", "url": "https://www.linkedin.com/posts/...",
       "titolo": "We are #hiring ...", "testo": "testo del post", "data": "2026-11-27", "fonte": "LinkedIn"}
    ],
    "follower": [
      {"competitor": "factorial", "canale": "instagram", "profilo": "factorial", "settimana": "2026-W49", "follower": 12345}
    ]
  }'
```

`tipo_fonte` può essere `linkedin_company`, `instagram`, `news_rss`, `job_postings`, `reviews`, `eventi` o `discovery`. `competitor` accetta l'id o il nome di `config/competitors.yaml`, oppure null per un segnale di tema. Non inviare nomi o profili di persone fisiche (docs/04, Note legali). Gli item entrano in coda e vengono classificati al giro successivo.

## Comandi

| Comando | A cosa serve |
|---|---|
| `npm run dev` | Dashboard in locale (senza password se `DASHBOARD_PASSWORD` non è impostata) |
| `npm test` | Test unitari; con `TEST_DATABASE_URL` anche quelli di integrazione su un PostgreSQL vero |
| `npm run job -- news` | Esegue un job da riga di comando (`--settimanale` forza i giri del lunedì) |
| `npm run eval:classificatore` | Casi di regressione del prompt di classificazione con Claude vero |

## Decisioni aperte

1. **Google News e robots.txt.** Il `robots.txt` di news.google.com (verificato il 2026-12-02) vieta `/rss/search` a tutti i bot. Con `rispetta_robots_txt: true` (oggi in `sources.yaml`) le query Google News vengono saltate e compaiono come errore in `/stato`. Ci sono tre strade: (a) aggiungere in `news_rss.feed_diretti` i feed RSS di testate e siti HR che li consentono; (b) usare un fornitore autorizzato (NewsAPI o GDELT, da integrare); (c) dopo una verifica legale, impostare `rispetta_robots_txt: false` solo per `news_rss`. Finché non si decide, la parte news del report si basa solo sui post inviati tramite ingest.
2. **Riga CVing della feature matrix.** Finché è vuota, la regola critica `rilascio_in_area_debole` non scatta e il report scrive "n.v." per i punteggi CVing.
3. **Owner degli alert.** `acquisizione` non ha un owner in `alerts.yaml`. Le menzioni Slack funzionano solo dopo aver impostato `SLACK_OWNER_<RUOLO>`.
4. **Definizione di settimana.** L'app usa la settimana ISO 8601 (lunedì–domenica). Va confermato che lo Storico del foglio usa la stessa: vedi l'intervallo "23–30 novembre" in docs/01, che con la settimana ISO è la W48 e non la W49.

## Costi indicativi

Il classificatore gira una volta per item, a effort `low`. L'analisi dei diff gira solo quando una pagina cambia. Il report gira una volta a settimana, a effort `high`. Il modello è configurabile con `CLAUDE_MODEL` (default `claude-opus-5-5`). Per ridurre i costi del classificatore si può indicare un modello più economico: è una scelta da fare dopo aver misurato la qualità con `npm run eval:classificatore`.
