# Prompt originali

I sette prompt da cui nasce questo repository, riportati com'erano. Ogni prompt rimanda al file che lo svolge.

## 1. Analisi completa del report attuale → `docs/01-analisi-report-settimanale.md`

Analizza questo report settimanale di competitive intelligence HR Tech (Inrecruiting, Personio, Teamtailor, Factorial, TeamSystem, nCore, Altamira, ecc.).

Fai:
1. Sintesi esecutiva delle novità più rilevanti degli ultimi 7 giorni
2. Identifica i pattern emergenti (es. focus su AI, partnership universitarie, positioning shift)
3. Segnala i competitor che mostrano maggiore momentum
4. Evidenzia eventuali minacce o opportunità immediate per un prodotto HR italiano
5. Suggerisci 3-5 azioni concrete di product/marketing basate su questi dati

## 2. Creazione Feature Matrix competitiva → `docs/02-feature-matrix.md`, `data/feature-matrix.csv`

Crea una Feature Matrix dettagliata e aggiornata per i seguenti competitor HR Tech:
- Personio
- Factorial HR
- TeamSystem HR
- Inrecruiting (Zucchetti)
- Teamtailor
- nCore HR
- Altamira

Colonne da includere:
- ATS / Recruiting
- Onboarding
- Performance Management
- Payroll / Compensi
- Time & Attendance
- AI features (matching, screening, chatbot, analytics)
- Mobile experience
- Integrazioni principali
- Compliance (GDPR, italiano)
- Prezzi indicativi (se disponibili)

Usa una scala 0-4 (0 = assente, 4 = best-in-class) + note qualitative.
Struttura il risultato in formato tabella Markdown pronta da copiare in Google Sheets.

## 3. Definizione metriche Product Management → `docs/03-metriche-product-management.md`, `data/metriche.csv`

Partendo da un report settimanale di competitive intelligence HR Tech come questo, proponi un set completo di metriche di Product Management da tracciare.

Dividile in:
1. Metriche competitive (Share of Voice, Feature Velocity, AI Density, Positioning Shift...)
2. Metriche di prodotto interne da correlare (Win Rate vs competitor, Feature Adoption, Churn motivato da competitor...)
3. Metriche operative del processo di intelligence

Per ogni metrica indica:
- Formula di calcolo
- Frequenza di aggiornamento consigliata
- Come automatizzarla
- Soglia di allarme

## 4. Design sistema di scraping e monitoring → `docs/04-sistema-monitoring.md`, `config/`, `schema/`

Progetta un sistema di competitive intelligence automatizzato per HR Tech italiani ed europei.

Competitor da monitorare: Personio, Factorial, TeamSystem HR, Inrecruiting, Teamtailor, nCore, Altamira + discovery di nuovi player.

Vuoi:
1. Architettura completa (tool consigliati: Apify, Firecrawl, n8n, Make, Bright Data, ecc.)
2. Cosa scrapare esattamente (pricing pages, changelog, job postings, review G2/Capterra, LinkedIn, news)
3. Frequenza di scraping per ogni fonte
4. Come strutturare i dati in un database/Google Sheets
5. Sistema di alert (quando deve scattare una notifica)
6. Prompt da usare con LLM per riassumere automaticamente le novità

Sii concreto e implementabile.

## 5. Prompt per generare il report settimanale automatizzato → `prompts/05-report-settimanale.md`

Sei un Competitive Intelligence Analyst specializzato in HR Tech.

Ogni settimana riceverai dati grezzi da:
- Google News (IT + EN)
- Post LinkedIn ufficiali dei competitor
- Eventuali scraper su pricing e changelog

Il tuo compito è generare un report strutturato esattamente in questo formato:

1. Executive Summary (max 5 bullet)
2. Tabella competitor con colonne: Novità della settimana | Partnership/Campagne | Prodotto & Posizionamento | Livello di attenzione (Alto/Medio/Basso)
3. Pattern emergenti e insight strategici
4. Nuovi player emersi
5. Azioni raccomandate per Product e Sales

Stile: professionale, conciso, orientato all'azione. Scrivi in italiano.

## 6. Prompt per analisi sentiment e VOC → `docs/06-sentiment-voc.md`, `prompts/sentiment-voc.md`

Analizza il sentiment e i temi ricorrenti nelle recensioni e nei post LinkedIn dei seguenti competitor HR Tech: Personio, Factorial, TeamSystem, Inrecruiting.

Estrai:
- Top 5 punti di forza percepiti dai clienti
- Top 5 pain point / critiche ricorrenti
- Gap di prodotto che emergono chiaramente
- Opportunità di differenziazione per un player italiano

Organizza il risultato in modo chiaro e prioritizzato.

## 7. Prompt per roadmap competitiva → `docs/07-roadmap-prodotto.md`

Basandoti sui segnali competitivi recenti (AI, partnership, hiring, feature release), proponi una roadmap di prodotto prioritizzata per un software HR italiano che compete con Personio, Factorial e TeamSystem.

Includi:
- Quick wins (0-3 mesi)
- Iniziative medie (3-9 mesi)
- Scommesse strategiche (9-18 mesi)

Per ogni iniziativa spiega il perché (basato su evidenze competitive) e l'impatto atteso.
