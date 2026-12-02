# 04 — Sistema di competitive intelligence automatizzato

Progetto di un sistema che raccoglie, pulisce, classifica e segnala le mosse dei competitor HR Tech italiani ed europei. È pensato per **evolvere il flusso attuale** (Google News + LinkedIn → foglio Competitors 2026), non per sostituirlo da un giorno all'altro.

**Competitor:** Personio, Factorial, TeamSystem HR, Inrecruiting (Zucchetti), Teamtailor, nCore HR, Altamira, StepsConnect, Arca24 (monitorati) e Jet HR (candidato), più **discovery** di nuovi player. Elenco completo in `config/competitors.yaml`.

---

## 1. Architettura

```
 FONTI                    RACCOLTA (n8n)             ELABORAZIONE                 STORAGE              USCITE
 ─────                    ──────────────             ────────────                 ───────              ──────
 Google News RSS  ─┐                                                                                 ┌─ Google Sheet "Competitors 2026"
 LinkedIn pagine  ─┤      collector per fonte        1. normalizza                 PostgreSQL (EU)     │   (vista per i reparti)
 Changelog / help ─┼──▶   (cron, retry, log)  ──▶    2. deduplica (URL+embed.) ──▶ + pgvector     ──▶ ├─ Dashboard metriche
 Pagine prezzi    ─┤      Firecrawl / Apify /         3. classifica (LLM)                              ├─ Alert Slack / email
 Annunci lavoro   ─┤      HTTP / RSS                  4. punteggio e alert                             └─ Report settimanale (LLM)
 Recensioni       ─┤                                  5. riassunto diff (LLM)
 Instagram        ─┤
 Discovery        ─┘
```

### Componenti e strumenti consigliati

| Livello | Scelta consigliata | Alternativa | Perché |
|---|---|---|---|
| Orchestrazione | **n8n self-hosted** su server UE (fase 1 implementata invece con i cron di Vercel: vedi `docs/08-app-vercel.md`) | Make | Workflow visuali, nodi HTTP/RSS/Postgres/Slack, costo prevedibile, dati in UE. Make va bene se il team lo usa già, ma diventa caro con molte esecuzioni. |
| Crawling pagine (prezzi, changelog, help center) | **Firecrawl** | Apify Website Content Crawler | Restituisce markdown pulito, ideale per il diff testuale e per l'LLM. |
| Fonti con protezioni anti-bot o dataset pronti | **Apify** (actor) | Bright Data (dataset) | Da usare **solo dove i termini d'uso lo consentono** (vedi "Note legali"). |
| News | **Google News RSS** (già in uso) | NewsAPI / GDELT | Gratuito e già funzionante. Va migliorato con query più precise e un filtro di pertinenza. |
| Storage | **PostgreSQL + pgvector** (es. Supabase, regione UE) | Solo Google Sheets | Il foglio non regge storico, deduplica e join. Resta come **vista** per i reparti. |
| LLM | Claude via API | Altro LLM via API | Classificazione, riassunto delle differenze, report settimanale. Prompt in `prompts/`. |
| Notifiche | Slack (canale `#ci-alert`) | Teams | Gli alert critici vanno su Slack subito, gli importanti nel digest Slack delle 17:00, il resto nel report del lunedì (`config/alerts.yaml`). |

## 2. Cosa raccogliere esattamente

| Fonte | Cosa estrarre | Per competitor | Strumento |
|---|---|---|---|
| **Pagine prezzi** | Nomi dei piani, prezzo e unità (per dipendente/utente), funzioni per piano, prove gratuite, minimi | Factorial (`factorial.it/pricing`), Personio (pagina piani Core/Pro), Teamtailor, Altamira, TeamSystem se pubblici | Firecrawl → snapshot in markdown → diff |
| **Changelog / what's new / release note** | Titolo del rilascio, data, area (ATS, AI, payroll…), descrizione | Personio "What's new" trimestrale, Factorial product launches, Teamtailor product news, Inrecruiting release note (Freshdesk), help center nCore | Firecrawl giornaliero + diff |
| **Help center / documentazione AI** | Nuove funzioni AI, fornitore del modello, dati usati, impostazioni | `support.personio.de` (pagina funzioni AI), supporto Teamtailor Co-pilot | Firecrawl settimanale |
| **Annunci di lavoro** | Titolo, funzione, paese, lingua richiesta, seniority, data | Pagine carriere di ciascun competitor (spesso su un ATS con feed pubblico) | HTTP/JSON o Firecrawl. Per LinkedIn Jobs solo tramite fornitore autorizzato |
| **LinkedIn – pagine aziendali** | Testo del post, data, tipo (prodotto, evento, hiring, opinione), link | Tutti | Metodo attuale. Valutare Apify solo nel rispetto dei termini di LinkedIn |
| **News** | Titolo, testata, data, link, competitor citato | Tutti + temi (AI Act, trasparenza retributiva, recruiting & AI) | Google News RSS IT+EN |
| **Recensioni G2 / Capterra** | Rating, data, pro, contro, dimensione azienda, settore | Tutti | Export mensile o dataset autorizzato |
| **Instagram** | Follower e post della settimana | Già in uso | Flusso attuale |
| **Eventi e webinar** | Titolo, data, tema, partner | Pagine eventi dei competitor | Firecrawl settimanale |
| **Discovery** | Nuovi nomi in news e categorie G2/Capterra "Recruiting" e "HR" Italia | – | RSS + LLM che filtra la pertinenza |

> **Correzione del rumore attuale.** Nel report della W49 sono finiti tra i segnali articoli di Vogue/GQ, un'azienda di colonnine elettriche (WROOM) come "nuovo competitor" e notizie di Vietnam.vn. Il passo 3 (classificazione LLM con soglia di pertinenza) scarta questi casi prima che arrivino al foglio.

## 3. Frequenze

| Fonte | Frequenza | Motivo |
|---|---|---|
| Pagine prezzi | Giornaliera (06:00) | Un cambio di prezzo è il segnale più azionabile per Sales |
| Changelog / release note | Giornaliera | I rilasci escono senza preavviso |
| News (RSS) | Ogni 6 ore | Volume alto, latenza bassa |
| LinkedIn | Giornaliera | Volume medio |
| Annunci di lavoro | Settimanale (lunedì) | Il segnale è nel trend, non nel singolo giorno |
| Help center / doc AI | Settimanale | Cambia meno spesso |
| Instagram | Settimanale | Già così |
| Recensioni | Mensile | Poche nuove recensioni al mese per i player italiani |
| Eventi e webinar | Settimanale (lunedì) | Pochi eventi al mese per competitor |
| Discovery | Settimanale | Sufficiente per nuovi entranti |
| Report settimanale | Lunedì 06:30 | Come oggi |

Configurazione in `config/sources.yaml`.

## 4. Struttura dei dati

### Database (PostgreSQL)

Schema completo in `schema/schema.sql`. Tabelle principali:

- `competitors`: anagrafica, domini, canali, stato (monitorato o candidato).
- `sources`: una riga per fonte e competitor (URL, tipo, frequenza, collector).
- `raw_items`: ciò che arriva dai collector, senza modifiche (per audit e riprocessamento).
- `signals`: segnali puliti e classificati (tipo, area, tema, rilevanza, sentiment, riassunto, embedding).
- `page_snapshots`: versioni in markdown di prezzi e changelog, con hash, per il diff.
- `job_postings`, `reviews`, `social_metrics`: dati strutturati specifici.
- `alerts`, `actions`, `signal_feedback`, `collector_runs`: notifiche, presa in carico, giudizio umano, log.

### Google Sheets (vista per i reparti)

Il foglio resta il punto di consultazione. Un workflow n8n lo **riscrive** dal database ogni lunedì, con queste schede:

| Scheda | Contenuto | Origine |
|---|---|---|
| Weekly Highlights | Report generato dal prompt `05` | LLM |
| Segnali | Una riga per segnale della settimana: competitor, tipo, area, rilevanza, riassunto, link | `signals` |
| Prezzi | Ultimo snapshot e ultime variazioni | `page_snapshots` |
| Rilasci | Rilasci per competitor e area | `signals` (tipo=release) |
| Annunci | Annunci aperti per competitor, funzione e paese | `job_postings` |
| Recensioni | Rating medio e temi del mese | `reviews` |
| Follower Instagram | Come oggi | `social_metrics` |
| Storico Intelligence | Come oggi (append) | `signals` |
| Azioni | Azioni proposte, owner, stato | `actions` |

Le colonne dello Storico restano compatibili con quelle attuali (Settimana, Sezione, Soggetto, Data, Titolo, Fonte, Link, Chiave), così la dashboard già collegata continua a funzionare.

## 5. Sistema di alert

Regole in `config/alerts.yaml`. Tre livelli:

| Livello | Quando | Canale | Esempi |
|---|---|---|---|
| **Critico** (subito) | Cambio prezzi o piani; acquisizione; rilascio in un'area dove CVing è a ≤ 2 nella feature matrix; annuncio di lavoro per il mercato italiano | Slack `#ci-alert` con menzione dell'owner | "Factorial cerca Partner Account Manager per il mercato italiano" |
| **Importante** (giornaliero) | Rilascio AI; partnership; Share of Voice di un competitor +50% sulla media; nuova normativa su temi monitorati; calo del rating medio delle recensioni (≥ 0,2) | Slack digest delle 17:00 | "Personio lancia l'Analytics Agent" |
| **Informativo** (settimanale) | Tutto il resto con rilevanza ≥ 0,5 | Report del lunedì | Post di employer branding |

Regole anti-rumore:
- Nessun alert se la rilevanza assegnata dall'LLM è < 0,5, o se la confidenza è < 0,6 (in quel caso il segnale va in revisione manuale).
- Al massimo 1 alert per competitor e tipo ogni 24 ore: gli altri finiscono nel digest.
- Ogni alert ha i pulsanti **Pertinente / Non pertinente** e **Prendo in carico**, che alimentano `signal_feedback` e `actions`.

## 6. Prompt LLM

Tutti i prompt sono in `prompts/`:

| Prompt | Quando gira | Input | Output |
|---|---|---|---|
| `classifica-segnale.md` | Su ogni nuovo item | Testo, fonte, competitor candidato | JSON: pertinenza, tipo, area, tema, rilevanza, sentiment, riassunto |
| `riassunto-novita.md` | Quando cambia una pagina prezzi o changelog | Snapshot precedente e attuale (diff) | JSON + 2 righe: cosa è cambiato, impatto per CVing |
| `05-report-settimanale.md` | Lunedì 06:30 | Segnali della settimana in JSON + metriche | Report nel formato fisso a 5 sezioni |
| `sentiment-voc.md` | Mensile | Recensioni del mese + titoli dei post LinkedIn | Punti di forza, pain point, gap, opportunità |

Regole comuni: output in JSON validato da uno schema (in n8n con un nodo di validazione), temperatura bassa, nessuna informazione che non sia nell'input, link sempre riportato.

## 7. Piano di rilascio

| Fase | Durata indicativa | Contenuto | Risultato |
|---|---|---|---|
| **1. Fondamenta** | 2–3 settimane | Postgres + schema, n8n, migrazione dei flussi attuali (News, LinkedIn, Instagram), classificatore e deduplica, riscrittura del foglio | Stesso report di oggi, senza rumore, con storico interrogabile |
| **2. Fonti nuove** | 3–4 settimane | Prezzi, changelog, help center, annunci di lavoro; alert critici su Slack | Feature Velocity, Pricing Change e Hiring Signal disponibili |
| **3. Chiusura del ciclo** | 3–4 settimane | Recensioni, discovery, Momentum Score, tabella azioni con owner, metriche operative | Il report misura anche se viene usato |

## 8. Note legali e di compliance

- **Termini d'uso.** LinkedIn, G2 e Capterra limitano lo scraping automatizzato. Prima di usare actor Apify o dataset Bright Data su queste fonti, va fatta una verifica legale. Le alternative sicure sono: API ufficiali dove esistono, export manuali, fornitori di dati con licenza.
- **Dati personali (GDPR).** Raccogliere solo dati aziendali. Dai post e dalle recensioni si salvano testo, data e ruolo, **non** nomi e profili di persone fisiche, salvo necessità documentata. Conservazione dei dati grezzi: 12 mesi.
- **Robots.txt e frequenze.** Rispettare `robots.txt` e limitare le richieste (es. 1 al secondo per dominio). Le frequenze in sezione 3 sono già basse.
- **Uso degli output LLM.** I riassunti sono generati automaticamente: nel foglio vanno marcati come tali, e un segnale "critico" va confermato da una persona prima di finire in un materiale esterno.
