# 08 — App su Vercel (fase 1 del sistema di monitoring)

Implementazione della fase 1 di `docs/04-sistema-monitoring.md` §7: Postgres + raccolta automatica + classificatore + alert + report + riscrittura del foglio. È un'app Next.js che gira su Vercel. Al posto di n8n ci sono i cron di Vercel.

**Nessun servizio a consumo.** L'app non chiama API di LLM né servizi di scraping a pagamento. La classificazione usa regole a parole chiave (`lib/pipeline/regole.ts`) e il report si compone dai dati. I prompt in `prompts/` restano come riferimento delle categorie e per le analisi fatte a mano o con Claude Code. La dashboard non ha login: chi ha il link vede i dati.

## Cosa fa

| Pezzo | Dove | Note |
|---|---|---|
| Raccolta news | `lib/collectors/news.ts` | Feed RSS (Google News e feed diretti), articoli fino a 14 giorni, deduplica per URL normalizzato |
| Pagine prezzi, changelog, help center AI, eventi | `lib/collectors/pagine.ts` | Snapshot in markdown, diff con lo snapshot precedente, prezzi prima/dopo estratti dalle righe cambiate |
| LinkedIn e Instagram | `POST /api/ingest` | Nessuno scraping: il flusso attuale invia i post e i follower all'app (formato sotto) |
| Classificazione | `lib/pipeline/regole.ts` | Regole a parole chiave sulle categorie di `prompts/classifica-segnale.md`; scarta il rumore (WROOM, GQ, …) e applica le soglie di `sources.yaml`. Meno precisa di un LLM: i segnali si confermano con "Pertinente / Non pertinente" |
| Alert | `lib/pipeline/alerts.ts` | Regole di `config/alerts.yaml`: i critici partono subito su Slack, gli importanti nel digest delle 17:00 |
| Report | `lib/pipeline/report.ts` | Struttura di `prompts/05-report-settimanale.md`: riassunto, tabella competitor con livello di attenzione, nuovi player e metriche si compilano da soli; pattern e azioni restano da scrivere |
| Foglio Google | `lib/pipeline/foglio.ts` | Append allo "Storico Intelligence" (colonne invariate), riscrittura di "Segnali" e "Weekly Highlights" |
| Dashboard | `app/` | Panoramica (SoV, AI Density, copertura), segnali con feedback e "Prendo in carico", report, azioni, matrice, stato |

Regole di alert, fonti, competitor e schema vengono letti da `config/` e `schema/` in fase di build (`scripts/build-config.ts`): per cambiare una regola basta modificare il file YAML e fare push. Alla prima richiesta l'app crea da sola le tabelle e allinea competitor e fonti alla configurazione.

## Messa in linea su Vercel

1. **Database.** Un PostgreSQL in regione UE: Neon dal Vercel Marketplace (Storage → Neon, regione Frankfurt), collegato al progetto. Vercel imposta `DATABASE_URL`.
2. **Variabili d'ambiente** (Project → Settings → Environment Variables): `DATABASE_URL`, `APP_URL`, `CRON_SECRET`, `INGEST_TOKEN`. Facoltative e gratuite: `SLACK_WEBHOOK_URL`, foglio Google. Elenco in `.env.example`.
3. **Deploy.** Ogni push su `main` viene pubblicato da Vercel. Le tabelle si creano alla prima apertura della dashboard.
4. **Primi dati.** Arrivano con i cron della mattina dopo, oppure subito inviando i post a `/api/ingest`.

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
| `npm run dev` | Dashboard in locale |
| `npm test` | Test unitari; con `TEST_DATABASE_URL` anche quelli di integrazione su un PostgreSQL vero |
| `npm run job -- news` | Esegue un job da riga di comando (`--settimanale` forza i giri del lunedì) |
| `npm run db:setup` | Crea schema e fonti a mano (l'app lo fa comunque da sola) |

## Decisioni aperte

1. **Google News e robots.txt.** Il `robots.txt` di news.google.com (verificato il 2026-12-02) vieta `/rss/search` a tutti i bot. Con `rispetta_robots_txt: true` (oggi in `sources.yaml`) le query Google News vengono saltate e compaiono come errore in `/stato`. Ci sono tre strade: (a) aggiungere in `news_rss.feed_diretti` i feed RSS di testate e siti HR che li consentono; (b) usare un fornitore autorizzato (NewsAPI o GDELT, da integrare); (c) dopo una verifica legale, impostare `rispetta_robots_txt: false` solo per `news_rss`. Finché non si decide, la parte news del report si basa solo sui post inviati tramite ingest.
2. **Riga CVing della feature matrix.** Finché è vuota, la regola critica `rilascio_in_area_debole` non scatta.
5. **Accesso alla dashboard.** È pubblica per chi ha il link. Per limitarla senza costi: Vercel → Settings → Deployment Protection (copre la produzione solo sui piani a pagamento), oppure reintrodurre una password nell'app.
3. **Owner degli alert.** `acquisizione` non ha un owner in `alerts.yaml`. Le menzioni Slack funzionano solo dopo aver impostato `SLACK_OWNER_<RUOLO>`.
4. **Definizione di settimana.** L'app usa la settimana ISO 8601 (lunedì–domenica). Va confermato che lo Storico del foglio usa la stessa: vedi l'intervallo "23–30 novembre" in docs/01, che con la settimana ISO è la W48 e non la W49.

## Costi

Nessuno oltre ai piani gratuiti di Vercel (Hobby) e Neon (Free): niente API a consumo. Il piano Hobby limita i cron a una volta al giorno, già rispettato da `vercel.json`.
