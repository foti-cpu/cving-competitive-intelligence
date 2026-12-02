# CLAUDE.md

Istruzioni per Claude Code su questo repository.

## Progetto

Base di competitive intelligence di **CVing** (cving.com), piattaforma italiana di recruiting: ATS proprietario, Recruiting Day, social e video recruiting, partnership Indeed, parte del Gruppo Umana.
Competitor monitorati: Personio, Factorial, TeamSystem HR, Inrecruiting (Zucchetti), Teamtailor, nCore HR, Altamira HRM, StepsConnect, Arca24; candidato: Jet HR.

Il dato di partenza è il Google Sheet **Competitors 2026** (report settimanale automatico da Google News e LinkedIn), che resta la vista per i reparti.

## Mappa dei file

- `docs/` — documenti per i reparti (analisi, feature matrix, metriche, design del sistema, voice of customer, roadmap). `docs/fonti.md` elenca le fonti.
- `data/` — CSV: `feature-matrix.csv` è la **fonte di verità** (formato lungo); `feature-matrix-punteggi.csv` si rigenera da quello. `metriche.csv` è il catalogo delle metriche.
- `config/` — `competitors.yaml`, `sources.yaml`, `alerts.yaml` per il sistema di monitoring.
- `schema/schema.sql` — schema PostgreSQL (pgvector opzionale). Le colonne di `signals` sono compatibili con lo Storico del foglio (Settimana, Sezione, Soggetto, Data, Titolo, Fonte, Link, Chiave).
- `prompts/` — prompt LLM del sistema. `00-prompt-originali.md` contiene le richieste da cui nasce il repo. L'app li legge in fase di build: il blocco ``` dopo "## System prompt" e quello dopo "## Messaggio utente" sono il prompt vero, i segnaposto `{{nome}}` vanno mantenuti.
- App Next.js per Vercel (fase 1 del monitoring): `app/`, `lib/`, `scripts/`, `tests/`, `proxy.ts`, `vercel.json`. Guida in `docs/08-app-vercel.md`. `lib/generated/` è generato da `npm run genconfig` e non va committato.

## Convenzioni

- Tutto in **italiano**, date ISO (`2026-12-02`), numeri all'italiana nei documenti (1.013; 0,96%).
- Ogni affermazione su un competitor ha una fonte (link inline o in `docs/fonti.md`). Se una cosa non è verificata, scrivere `n.v.`: non inventare punteggi, prezzi o date.
- La feature matrix usa la scala 0–4 con nota e confidenza (`alta`/`media`/`bassa`; per le righe CVing ancora da compilare è ammesso `da validare`, per i prezzi indicativi la confidenza può restare vuota). Se cambi un punteggio, aggiorna nota, fonte e confidenza nel CSV lungo e poi rigenera il CSV sintetico e la tabella in `docs/02-feature-matrix.md`.
- Prima di modificare `schema/schema.sql`, verificalo su un PostgreSQL locale (`psql -v ON_ERROR_STOP=1 -f schema/schema.sql`).
- I file YAML devono restare validi (`python3 -c "import yaml,sys; [yaml.safe_load(open(f)) for f in sys.argv[1:]]" config/*.yaml`).
- Dopo modifiche al codice: `npm run typecheck`, `npm test` (con `TEST_DATABASE_URL` per i test di integrazione) e `npm run build`. Se cambi un prompt, lancia anche `npm run eval:classificatore` (richiede `ANTHROPIC_API_KEY`).
- Scraping: rispettare termini d'uso e robots.txt (vedi `docs/04-sistema-monitoring.md`, "Note legali"). Niente dati personali di persone fisiche nei dati raccolti.

## Stato e prossimi passi

- v0.1: tutto è una bozza da validare con Product, Sales e Marketing.
- La riga **CVing** nella feature matrix è da compilare con il team prodotto.
- La fase 1 del sistema di monitoring è implementata come app Vercel (`docs/08-app-vercel.md`, con i cron di Vercel al posto di n8n), ma non è ancora in linea. Le decisioni aperte sono elencate in fondo a `docs/08`. Fasi 2–3 in `docs/04-sistema-monitoring.md` §7.
- Nel CRM servono i campi "competitor presente" e "motivo di perdita" per le metriche interne di `docs/03-metriche-product-management.md`.
