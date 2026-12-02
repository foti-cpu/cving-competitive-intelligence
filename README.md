# CVing — Competitive Intelligence HR Tech

Base di lavoro per il monitoraggio competitivo di CVing: analisi, metriche, design del sistema automatico, prompt e roadmap di prodotto. Nasce dal foglio **Competitors 2026** (report settimanale automatico su Google News e LinkedIn) e da una ricerca web aggiornata a dicembre 2026.

> Stato: **v0.1 — bozza da validare**. Punteggi, stime e priorità sono proposte di partenza: vanno verificati con Product, Sales e Marketing prima di essere usati all'esterno.

## Struttura

```
.
├── docs/
│   ├── 01-analisi-report-settimanale.md   # analisi del report W49 (23–30/11/2026)
│   ├── 02-feature-matrix.md               # matrice funzionale 0–4 con note
│   ├── 03-metriche-product-management.md  # catalogo metriche: formula, frequenza, automazione, soglie
│   ├── 04-sistema-monitoring.md           # architettura del sistema di CI automatizzato
│   ├── 06-sentiment-voc.md                # voice of customer da recensioni e post
│   ├── 07-roadmap-prodotto.md             # roadmap prioritizzata 0–3 / 3–9 / 9–18 mesi
│   ├── 08-app-vercel.md                   # app di monitoring (fase 1): messa in linea su Vercel, cron, ingest
│   └── fonti.md                           # fonti consultate
├── data/
│   ├── feature-matrix.csv                 # matrice in formato lungo: punteggio, nota, fonte, confidenza
│   ├── feature-matrix-punteggi.csv        # matrice sintetica pronta per Google Sheets
│   └── metriche.csv                       # catalogo metriche in formato tabellare
├── config/
│   ├── competitors.yaml                   # anagrafica competitor e canali
│   ├── sources.yaml                       # fonti, frequenze, strumenti
│   └── alerts.yaml                        # regole di alert
├── schema/
│   └── schema.sql                         # schema PostgreSQL del data store
└── prompts/
    ├── 00-prompt-originali.md             # i 7 prompt di partenza
    ├── 05-report-settimanale.md           # system prompt per il report automatico
    ├── classifica-segnale.md              # classificazione e scoring di un singolo segnale
    ├── riassunto-novita.md                # riassunto di pagine changelog/pricing cambiate
    └── sentiment-voc.md                   # estrazione VOC da recensioni

App (Next.js su Vercel, vedi docs/08-app-vercel.md)
├── app/                                   # dashboard e API (cron, ingest, esecuzione manuale)
├── lib/                                   # collector, classificatore, alert, report, foglio Google
├── scripts/                               # build della config, setup del DB, job da riga di comando, eval
├── tests/                                 # test unitari e di integrazione
├── proxy.ts                               # accesso con password alla dashboard
└── vercel.json                            # regione e cron
```

Il punto 5 dei prompt originali (report settimanale) è in `prompts/05-report-settimanale.md`, perché è un prompt e non un documento.

## Come usarlo

- **Product**: parte da `docs/07-roadmap-prodotto.md` e `docs/02-feature-matrix.md`.
- **Sales**: `docs/02-feature-matrix.md` (colonna note) e `docs/06-sentiment-voc.md` per obiezioni e argomenti.
- **Marketing**: `docs/01-analisi-report-settimanale.md` e le metriche competitive in `docs/03-metriche-product-management.md`.
- **Operations / chi mantiene il sistema**: `docs/04-sistema-monitoring.md`, `docs/08-app-vercel.md`, `config/`, `schema/`, `prompts/`.

## Convenzioni

- Lingua: italiano. Date in formato ISO (`2026-12-02`).
- Ogni affermazione su un competitor riporta la fonte (link in `docs/fonti.md` o inline).
- `n.v.` = non verificato da fonte pubblica. Non va trasformato in un numero senza verifica.
- Un aggiornamento della matrice o della roadmap si fa con una pull request che indica le fonti nuove.

## Prossimi passi suggeriti

1. Validare la feature matrix con chi conosce il prodotto CVing (colonna CVing da completare).
2. Aggiungere al CRM i campi "competitor presente" e "motivo di perdita" (abilitano le metriche interne di `docs/03-metriche-product-management.md`).
3. Mettere in linea la fase 1 del sistema di monitoring su Vercel (`docs/08-app-vercel.md`) e chiudere le decisioni aperte elencate lì (Google News e robots.txt, owner degli alert, definizione di settimana).
