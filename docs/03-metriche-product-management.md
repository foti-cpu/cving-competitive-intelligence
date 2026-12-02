# 03 — Metriche di Product Management

Catalogo delle metriche da tracciare a partire dal report settimanale di competitive intelligence. Lo stesso catalogo, in formato tabellare, è in `data/metriche.csv`.

**Come sono organizzate**
1. **Competitive**: cosa fanno i competitor. Si calcolano dai dati del sistema di monitoring (`04`).
2. **Interne**: come i movimenti dei competitor si vedono nei nostri numeri. Servono il CRM e gli analytics di prodotto.
3. **Operative**: se il sistema di intelligence funziona.

**Priorità di avvio.** Non serve partire con tutto. In ordine:
1. Share of Voice, AI Density e Copertura: già calcolabili oggi dal foglio e già presenti nella dashboard.
2. Competitor Encounter Rate, Win Rate vs competitor e Motivi di perdita: richiedono **due campi nel CRM** e sono le più utili per Sales e management.
3. Pricing Change, Feature Velocity e Hiring Signal: richiedono i nuovi collector della fase 2 del sistema di monitoring.

**Soglie.** I valori indicati sono un punto di partenza. Dopo 8–12 settimane di dati vanno ricalibrati su media e deviazione standard reali, per evitare troppi allarmi o nessuno.

## 1. Metriche competitive

### Share of Voice (`sov`)

Quota dei segnali di un competitor sul totale dei segnali competitor.

- **Formula:** segnali_competitor_X / segnali_totali_competitor, finestra 4 settimane
- **Frequenza:** Settimanale
- **Automazione:** Query su tabella signals (sezione=competitor) raggruppata per competitor; già calcolata nella dashboard
- **Soglia di allarme:** Variazione > +50% rispetto alla media 4 settimane, o nuovo competitor > 10% di quota

### Feature Velocity (`feature_velocity`)

Rilasci di prodotto pubblicati da un competitor.

- **Formula:** n. item con tipo=release dal changelog/release note per competitor / mese
- **Frequenza:** Mensile (raccolta giornaliera)
- **Automazione:** Firecrawl su pagine changelog/what's new, diff con snapshot precedente, LLM classifica tipo=release
- **Soglia di allarme:** > 2× la media mobile 3 mesi, o rilascio in un'area dove CVing ha punteggio ≤ 2

### AI Density (`ai_density`)

Quota della comunicazione di un competitor che parla di AI.

- **Formula:** post_e_notizie_con_tema_AI / post_e_notizie_totali, per competitor, finestra 4 settimane
- **Frequenza:** Settimanale
- **Automazione:** Classificatore LLM sul campo tema (più affidabile della regex usata oggi in dashboard)
- **Soglia di allarme:** > 40% per due settimane consecutive, o +15 punti in 4 settimane

### Positioning Shift (`positioning_shift`)

Quanto cambia il messaggio di un competitor nel tempo.

- **Formula:** 1 − similarità coseno tra il centroide degli embedding dei messaggi del mese corrente e dei 3 mesi precedenti
- **Frequenza:** Mensile
- **Automazione:** Embedding dei titoli/testi (es. text-embedding) salvati in signals.embedding; job mensile
- **Soglia di allarme:** > 0,25 (cambio netto); verificare con lettura umana

### Pricing Change Events (`pricing_change`)

Modifiche a listini, piani o pacchetti.

- **Formula:** n. differenze rilevate sulla pagina prezzi (nuovo piano, prezzo, feature spostata tra piani)
- **Frequenza:** Giornaliera
- **Automazione:** Firecrawl + diff testuale su pricing_snapshots; LLM riassume la differenza
- **Soglia di allarme:** Qualsiasi variazione di prezzo o di piano: alert immediato

### Hiring Signal Index (`hiring_signal`)

Dove sta investendo un competitor, letto dagli annunci di lavoro.

- **Formula:** n. annunci aperti per funzione (Sales, Product, Eng, CS) e paese; variazione % su 4 settimane
- **Frequenza:** Settimanale
- **Automazione:** Pagine carriere/ATS pubblici dei competitor (es. JSON delle job board), LinkedIn Jobs via fornitore autorizzato
- **Soglia di allarme:** Annuncio con paese=Italia o lingua=italiano; oppure +30% annunci Sales in 4 settimane

### Partnership & M&A (`partnership_count`)

Accordi, acquisizioni, partnership annunciate.

- **Formula:** n. segnali con tipo in (partnership, acquisizione) per competitor / trimestre
- **Frequenza:** Settimanale
- **Automazione:** Classificatore LLM su news e post
- **Soglia di allarme:** Qualsiasi acquisizione; partnership in Italia o con università italiane

### Review Rating Trend (`review_trend`)

Andamento delle valutazioni su G2/Capterra.

- **Formula:** media rating 90 giorni − media rating 90 giorni precedenti; n. nuove recensioni
- **Frequenza:** Mensile
- **Automazione:** Scraping schede recensioni (rispettando i termini d'uso) o export manuale; tabella reviews
- **Soglia di allarme:** Calo ≥ 0,2 punti o quota recensioni 1–2 stelle > 15%

### Momentum Score (`momentum`)

Indice composito per ordinare i competitor da guardare.

- **Formula:** media pesata dei punteggi z di: SoV (0,25), Feature Velocity (0,25), Hiring Signal (0,2), Partnership (0,15), crescita social (0,15)
- **Frequenza:** Settimanale
- **Automazione:** Vista SQL sui KPI precedenti
- **Soglia di allarme:** Competitor che entra nei primi 3 per la prima volta

## 2. Metriche di prodotto interne da correlare

### Competitor Encounter Rate (`encounter_rate`)

Quanto spesso un competitor è presente nelle trattative.

- **Formula:** opportunità con competitor X / opportunità create nel periodo
- **Frequenza:** Mensile
- **Automazione:** Campo obbligatorio 'competitor presente' nel CRM; export o connettore CRM
- **Soglia di allarme:** > 30% per un singolo competitor, o +10 punti in un trimestre

### Win Rate vs competitor (`win_rate_vs`)

Tasso di vittoria quando un competitor è in gara.

- **Formula:** opportunità vinte con competitor X / opportunità chiuse (vinte+perse) con competitor X
- **Frequenza:** Mensile
- **Automazione:** CRM
- **Soglia di allarme:** < 30% o calo di 10 punti su trimestre

### Motivi di perdita (`loss_reasons`)

Distribuzione dei motivi di perdita codificati.

- **Formula:** perse per motivo M / perse totali, per competitor
- **Frequenza:** Mensile
- **Automazione:** Picklist obbligatoria nel CRM (prezzo, AI, integrazioni, suite completa, brand, supporto, Umana)
- **Soglia di allarme:** Un motivo > 35% delle perdite contro un competitor

### Churn verso competitor (`churn_competitor`)

Clienti persi che passano a un competitor.

- **Formula:** clienti disdetti con destinazione nota = X / clienti disdetti
- **Frequenza:** Trimestrale
- **Automazione:** Exit survey obbligatoria e campo CRM
- **Soglia di allarme:** Qualsiasi churn verso un competitor su un cliente top 20

### Ciclo di vendita vs competitor (`sales_cycle_vs`)

Durata delle trattative quando c'è un competitor.

- **Formula:** mediana giorni (creazione → chiusura) con competitor X / mediana senza competitor
- **Frequenza:** Trimestrale
- **Automazione:** CRM
- **Soglia di allarme:** Rapporto > 1,4

### Profondità sconto vs competitor (`discount_depth`)

Sconto medio concesso quando c'è un competitor.

- **Formula:** media (listino − prezzo firmato)/listino, con competitor X
- **Frequenza:** Trimestrale
- **Automazione:** CRM / CPQ
- **Soglia di allarme:** > 20% o +5 punti sul trimestre

### Feature Adoption (`feature_adoption`)

Uso delle funzioni con cui rispondiamo ai competitor.

- **Formula:** account attivi che usano la feature F negli ultimi 30 gg / account attivi
- **Frequenza:** Mensile
- **Automazione:** Product analytics (eventi della piattaforma)
- **Soglia di allarme:** < 20% dopo 90 giorni dal rilascio

### Time to Parity (`time_to_parity`)

Tempo per colmare un gap competitivo.

- **Formula:** giorni da rilascio del competitor a rilascio equivalente CVing
- **Frequenza:** Per iniziativa
- **Automazione:** Collegare gli item di roadmap ai segnali (signals.id)
- **Soglia di allarme:** > 180 giorni su una feature marcata 'parità necessaria'

### Fiducia nell'AI (`ai_trust`)

Percezione dell'AI di CVing da parte di clienti HR.

- **Formula:** % clienti che concordano con 'capisco perché l'AI suggerisce un candidato' (survey in-app)
- **Frequenza:** Trimestrale
- **Automazione:** Survey in-app breve dopo l'uso dello screening
- **Soglia di allarme:** < 60%

## 3. Metriche operative del processo di intelligence

### Copertura (`coverage`)

Competitor monitorati che hanno prodotto almeno un segnale.

- **Formula:** competitor con ≥1 segnale nella settimana / competitor monitorati
- **Frequenza:** Settimanale
- **Automazione:** Query su signals; già nella dashboard
- **Soglia di allarme:** < 50% per 2 settimane (fonte probabilmente rotta)

### Diversità delle fonti (`source_diversity`)

Quanto il monitoraggio dipende da una sola fonte.

- **Formula:** 1 − indice di Herfindahl sulle quote per tipo di fonte (LinkedIn, news, changelog, pricing, job, review)
- **Frequenza:** Settimanale
- **Automazione:** Query su signals.source_type
- **Soglia di allarme:** Quota della fonte principale > 70% (oggi LinkedIn ~95%)

### Precisione (pertinenza) (`precision`)

Quota dei segnali pubblicati che sono davvero pertinenti.

- **Formula:** segnali marcati pertinenti / segnali revisionati (campione di 20 a settimana)
- **Frequenza:** Settimanale
- **Automazione:** Pulsante pertinente/non pertinente nel foglio o in Slack; tabella signal_feedback
- **Soglia di allarme:** < 85%

### Duplicati (`dup_rate`)

Segnali duplicati nello stesso report.

- **Formula:** segnali con similarità > 0,9 a un altro della stessa settimana / segnali
- **Frequenza:** Settimanale
- **Automazione:** Deduplica per URL normalizzato + similarità embedding
- **Soglia di allarme:** > 5%

### Latenza (`latency`)

Tempo tra pubblicazione del fatto e sua presenza nel sistema.

- **Formula:** mediana (ingested_at − published_at)
- **Frequenza:** Settimanale
- **Automazione:** Timestamp in raw_items
- **Soglia di allarme:** > 48 ore per news e changelog; > 24 ore per pricing

### Esecuzioni riuscite (`run_success`)

Affidabilità dei collector.

- **Formula:** esecuzioni riuscite / esecuzioni pianificate, per collector
- **Frequenza:** Giornaliera
- **Automazione:** Log del workflow n8n in collector_runs
- **Soglia di allarme:** < 95% su 7 giorni, o 2 fallimenti consecutivi

### Azioni eseguite (`action_rate`)

Quota delle azioni consigliate che qualcuno prende in carico.

- **Formula:** azioni con stato in (fatta, in corso) / azioni proposte, per reparto
- **Frequenza:** Mensile
- **Automazione:** Tabella actions con owner e stato; reminder automatico
- **Soglia di allarme:** < 40%

### Tempo di reazione (`time_to_action`)

Tempo tra un segnale ad alta priorità e la prima azione.

- **Formula:** mediana (action.created_at − alert.sent_at)
- **Frequenza:** Mensile
- **Automazione:** Collegare action.signal_id ad alert
- **Soglia di allarme:** > 5 giorni lavorativi

### Costo per segnale utile (`cost_per_signal`)

Sostenibilità del sistema.

- **Formula:** (costi strumenti + LLM del mese) / segnali pertinenti del mese
- **Frequenza:** Mensile
- **Automazione:** Fatture strumenti + contatore token
- **Soglia di allarme:** > €2 per segnale pertinente

## Come si collegano tra loro

Le metriche competitive diventano utili quando si **correlano** con quelle interne:
- Una **Feature Velocity** alta di un competitor in un'area seguita da un calo del **Win Rate** contro di lui indica un gap di prodotto: va in roadmap.
- Un **Hiring Signal** con annunci per il mercato italiano seguito da un aumento dell'**Encounter Rate** indica che il competitor sta entrando nei nostri deal: servono battlecard e argomenti per i partner.
- Una **AI Density** alta dei competitor con **Motivi di perdita = AI** in crescita indica un problema di percezione più che di funzioni: va lavorato con marketing e demo.

Ogni trimestre il product manager pubblica una vista con queste tre coppie, nella dashboard o in un documento breve.
