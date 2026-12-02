-- Schema PostgreSQL per il sistema di competitive intelligence CVing.
-- Richiede PostgreSQL 14+. L'estensione pgvector è opzionale: se non disponibile,
-- la colonna embedding resta NULL e la deduplica usa solo l'URL normalizzato.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS vector;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pgvector non disponibile: embedding disattivati';
END $$;

-- Anagrafica -----------------------------------------------------------------

CREATE TABLE competitors (
  id            text PRIMARY KEY,                 -- es. 'personio' (come in config/competitors.yaml)
  nome          text NOT NULL,
  tipo          text NOT NULL CHECK (tipo IN ('suite','ats','suite_mid','altro')),
  paese         text,
  stato         text NOT NULL DEFAULT 'monitorato' CHECK (stato IN ('monitorato','candidato','escluso')),
  sito          text,
  note          text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sources (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  competitor_id  text REFERENCES competitors(id),  -- NULL per fonti di tema/discovery
  tipo           text NOT NULL CHECK (tipo IN ('pricing_page','changelog','help_center_ai','news_rss',
                                               'linkedin_company','job_postings','reviews','instagram','discovery','eventi')),
  url            text NOT NULL,
  cron           text NOT NULL,
  strumento      text NOT NULL,                     -- firecrawl, apify, http_rss, ...
  attiva         boolean NOT NULL DEFAULT true,
  UNIQUE (tipo, url)
);

-- Raccolta -------------------------------------------------------------------

CREATE TABLE collector_runs (
  id           bigserial PRIMARY KEY,
  source_id    uuid REFERENCES sources(id),
  started_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz,
  esito        text CHECK (esito IN ('ok','errore','parziale')),
  items        integer DEFAULT 0,
  errore       text
);

CREATE TABLE raw_items (
  id             bigserial PRIMARY KEY,
  source_id      uuid REFERENCES sources(id),
  run_id         bigint REFERENCES collector_runs(id),
  url            text,
  url_norm       text,                               -- URL senza parametri di tracciamento
  titolo         text,
  testo          text,
  published_at   timestamptz,
  ingested_at    timestamptz NOT NULL DEFAULT now(),
  payload        jsonb                               -- risposta originale del collector
);
CREATE INDEX raw_items_url_norm_idx ON raw_items (url_norm);

CREATE TABLE page_snapshots (
  id             bigserial PRIMARY KEY,
  source_id      uuid NOT NULL REFERENCES sources(id),
  catturata_at   timestamptz NOT NULL DEFAULT now(),
  contenuto_md   text NOT NULL,
  hash           text NOT NULL,
  diff_md        text,                               -- differenza rispetto allo snapshot precedente
  UNIQUE (source_id, hash)
);

-- Segnali classificati ---------------------------------------------------------

CREATE TABLE signals (
  id             bigserial PRIMARY KEY,
  raw_item_id    bigint REFERENCES raw_items(id),
  competitor_id  text REFERENCES competitors(id),    -- NULL per segnali di tema
  settimana      text NOT NULL,                       -- 'YYYY-Www', compatibile con lo Storico del foglio
  sezione        text NOT NULL CHECK (sezione IN ('Competitor','Tema','Discovery')),
  tema           text,                                -- es. 'Recruiting & AI', 'AI Act e lavoro'
  tipo           text NOT NULL CHECK (tipo IN ('release','pricing_change','partnership','acquisizione','hiring',
                                               'evento','campagna','opinione','normativa','recensione','altro')),
  area           text,                                -- area della feature matrix (ATS, AI, Payroll, ...)
  pertinente     boolean NOT NULL,
  rilevanza      numeric(3,2) CHECK (rilevanza BETWEEN 0 AND 1),
  confidenza     numeric(3,2) CHECK (confidenza BETWEEN 0 AND 1),
  sentiment      text CHECK (sentiment IN ('positivo','neutro','negativo')),
  titolo         text NOT NULL,
  riassunto      text,
  impatto_cving  text,
  fonte          text,                                -- testata o canale (LinkedIn, Il Sole 24 Ore, ...)
  source_type    text,
  link           text,
  data_evento    date,
  chiave         text UNIQUE,                         -- come la colonna Chiave dello Storico (deduplica)
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX signals_settimana_idx ON signals (settimana);
CREATE INDEX signals_competitor_idx ON signals (competitor_id, settimana);

DO $$ BEGIN
  ALTER TABLE signals ADD COLUMN embedding vector(1024);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'colonna embedding non creata';
END $$;

-- Dati strutturati -------------------------------------------------------------

CREATE TABLE job_postings (
  id             bigserial PRIMARY KEY,
  competitor_id  text NOT NULL REFERENCES competitors(id),
  titolo         text NOT NULL,
  funzione       text,                                -- Sales, Product, Engineering, CS, Marketing, Altro
  paese          text,
  lingua         text,
  seniority      text,
  url            text,
  prima_vista    date NOT NULL,
  ultima_vista   date NOT NULL,
  UNIQUE (competitor_id, url)
);

CREATE TABLE reviews (
  id               bigserial PRIMARY KEY,
  competitor_id    text NOT NULL REFERENCES competitors(id),
  piattaforma      text NOT NULL,                     -- g2, capterra_it, ...
  rating           numeric(2,1),
  data             date,
  pro              text,
  contro           text,
  dimensione_azienda text,
  settore          text,
  url              text,
  temi             text[],                            -- valorizzati dal prompt sentiment-voc
  UNIQUE (piattaforma, url)
);

CREATE TABLE social_metrics (
  competitor_id  text REFERENCES competitors(id),
  canale         text NOT NULL,                       -- instagram, linkedin
  profilo        text NOT NULL,
  settimana      text NOT NULL,
  follower       integer,
  PRIMARY KEY (profilo, canale, settimana)
);

-- Uso del report ---------------------------------------------------------------

CREATE TABLE alerts (
  id          bigserial PRIMARY KEY,
  signal_id   bigint NOT NULL REFERENCES signals(id),
  regola      text NOT NULL,                          -- nome della regola in config/alerts.yaml
  livello     text NOT NULL CHECK (livello IN ('critico','importante','informativo')),
  canale      text,
  sent_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE actions (
  id          bigserial PRIMARY KEY,
  signal_id   bigint REFERENCES signals(id),
  alert_id    bigint REFERENCES alerts(id),
  reparto     text NOT NULL CHECK (reparto IN ('Sales','Marketing','Product','Operations','Management')),
  descrizione text NOT NULL,
  owner       text,
  stato       text NOT NULL DEFAULT 'proposta' CHECK (stato IN ('proposta','in_corso','fatta','scartata')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE signal_feedback (
  signal_id   bigint NOT NULL REFERENCES signals(id),
  utente      text NOT NULL,
  pertinente  boolean NOT NULL,
  nota        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (signal_id, utente)
);

-- Viste per le metriche (docs/03) ----------------------------------------------

-- Share of Voice settimanale per competitor
CREATE VIEW v_share_of_voice AS
SELECT settimana, competitor_id,
       count(*) AS segnali,
       round(count(*)::numeric / sum(count(*)) OVER (PARTITION BY settimana), 3) AS quota
FROM signals
WHERE sezione = 'Competitor' AND pertinente
GROUP BY settimana, competitor_id;

-- AI Density settimanale per competitor
CREATE VIEW v_ai_density AS
SELECT settimana, competitor_id,
       round(avg(CASE WHEN tema ILIKE '%AI%' OR area = 'AI features' THEN 1 ELSE 0 END), 3) AS ai_density
FROM signals
WHERE sezione = 'Competitor' AND pertinente
GROUP BY settimana, competitor_id;

-- Copertura e diversità delle fonti
CREATE VIEW v_copertura AS
SELECT s.settimana,
       count(DISTINCT s.competitor_id) AS competitor_attivi,
       (SELECT count(*) FROM competitors WHERE stato = 'monitorato') AS competitor_monitorati
FROM signals s
WHERE s.sezione = 'Competitor' AND s.pertinente
GROUP BY s.settimana;

CREATE VIEW v_fonti AS
SELECT settimana, source_type, count(*) AS segnali,
       round(count(*)::numeric / sum(count(*)) OVER (PARTITION BY settimana), 3) AS quota
FROM signals
WHERE sezione = 'Competitor' AND pertinente
GROUP BY settimana, source_type;

-- Precisione dai giudizi umani
CREATE VIEW v_precisione AS
SELECT s.settimana,
       round(avg(CASE WHEN f.pertinente THEN 1 ELSE 0 END), 3) AS precisione,
       count(*) AS giudizi
FROM signal_feedback f JOIN signals s ON s.id = f.signal_id
GROUP BY s.settimana;

-- Azioni eseguite per reparto
CREATE VIEW v_azioni AS
SELECT reparto,
       count(*) FILTER (WHERE stato IN ('in_corso','fatta'))::numeric / NULLIF(count(*),0) AS tasso_azione,
       count(*) AS proposte
FROM actions
GROUP BY reparto;
