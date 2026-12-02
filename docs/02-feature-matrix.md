# 02 — Feature matrix competitiva

**Aggiornata al:** 2 dicembre 2026 · **Scala:** 0 = assente, 1 = di base o solo tramite un altro prodotto della stessa suite, 2 = presente ma limitato, 3 = solido, 4 = tra i migliori del segmento.

> **Come leggerla.** I punteggi sono una **stima da fonti pubbliche** (siti dei vendor, release note, schede Capterra/G2): non da prove dirette dei prodotti. Ogni cella ha una nota e un livello di confidenza nel file `data/feature-matrix.csv`. Dove la fonte non c'è, la nota dice `n.v.`. Prima di usare la matrice in una trattativa, chiedere a chi ha visto una demo di confermare le celle a confidenza bassa.

## Matrice sintetica

Pronta da incollare in Google Sheets (oppure importare direttamente `data/feature-matrix-punteggi.csv`).

| Competitor | ATS | Onb. | Perf. | Payroll | T&A | AI | Mobile | Integr. | Compl. IT | Prezzi |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|---|
| Personio | 3 | 3 | 3 | 2 | 3 | 4 | 3 | 3 | 3 | Su richiesta (piani Core/Pro) |
| Factorial HR | 3 | 3 | 3 | 2 | 4 | 4 | 3 | 3 | 3 | Da ~€5,9 dipendente/mese, piani su misura |
| TeamSystem HR | 3 | 3 | 3 | 4 | 4 | 3 | 3 | 3 | 4 | Su richiesta, per modulo |
| Inrecruiting (Zucchetti) | 4 | 2 | 1 | 1 | 1 | 3 | 3 | 3 | 4 | Su richiesta |
| Teamtailor | 4 | 2 | 0 | 0 | 0 | 3 | 3 | 4 | 3 | Su richiesta, solo preventivo |
| nCore HR | 4 | 1 | 0 | 0 | 0 | 3 | 2 | 3 | 3 | Su richiesta |
| Altamira HRM | 3 | 3 | 3 | 1 | 2 | 2 | 3 | 3 | 4 | Su richiesta, per modulo |

## Cosa dice la matrice

- **Due modelli di prodotto diversi.** Personio, Factorial e TeamSystem sono **suite** (anagrafica, presenze, paghe, performance) con un ATS incluso. Inrecruiting, Teamtailor e nCore sono **specialisti del recruiting**. Altamira sta in mezzo. CVing compete testa a testa con gli specialisti e "di lato" con le suite, che includono un ATS sufficiente.
- **L'AI è ormai parità competitiva.** Tutti hanno almeno riassunto del CV, matching o screening. Il salto in corso è verso gli **agenti** che eseguono compiti (Factorial One, Personio Analytics Agent e Talent Screening Agent, nCore Claire, Inrecruiting Conversa PreScreen).
- **La compliance italiana è il vantaggio dei player locali.** TeamSystem, Inrecruiting e Altamira hanno 4. I player internazionali sono forti sul GDPR ma meno sulla normativa italiana del lavoro.
- **Prezzi quasi mai pubblici.** Solo Factorial espone un prezzo di partenza (da circa €5,9 per dipendente al mese). Gli altri lavorano a preventivo. Un listino trasparente può essere un elemento di differenziazione.

## Dove si posiziona CVing

La riga di CVing è in `data/feature-matrix.csv` con i soli elementi noti dallo SWOT interno ed è **da compilare con il team prodotto**. In base allo SWOT, i punti di forza da far pesare nella matrice sono:
- Recruiting Day end-to-end e assunzioni massive con Indeed: nessun competitor in tabella ha un format evento integrato.
- Social e video recruiting per l'employer branding.
- Il gruppo Umana: 150 filiali e oltre 1.500 persone sul territorio.

## Dettaglio per competitor

### Personio

| Area | Punt. | Nota | Confidenza |
|---|:-:|---|---|
| ATS / Recruiting | 3 | ATS integrato nella suite, career page, pipeline; Talent Screening Agent per prioritizzare le candidature | media |
| Onboarding | 3 | Onboarding con workflow e documenti; abbinamento attributi con AI in fase di setup | media |
| Performance Management | 3 | Cicli di review con riassunti AI, Career Frameworks | media |
| Payroll / Compensi | 2 | Payroll nella suite e badge G2 Payroll Leader; copertura paghe italiana nativa non verificata | bassa |
| Time & Attendance | 3 | Presenze e assenze nel Core HR | media |
| AI features | 4 | Personio Assistant, Analytics Agent (report su richiesta, 10/2026), Talent Screening Agent; AI a crediti; fornitore dichiarato per funzione | alta |
| Mobile experience | 3 | App migliorata (HUG 2025) ma recensioni segnalano funzioni mobile limitate | media |
| Integrazioni principali | 3 | Accesso API nel piano Pro, marketplace di integrazioni | media |
| Compliance (GDPR, Italia) | 3 | GDPR solido, operativo in Italia; adattamento a CCNL e normativa italiana n.v. | bassa |

### Factorial HR

| Area | Punt. | Nota | Confidenza |
|---|:-:|---|---|
| ATS / Recruiting | 3 | ATS nella suite; riassunti CV istantanei e screening con agenti | media |
| Onboarding | 3 | Modelli onboarding/offboarding, documenti e firma elettronica nel Core | alta |
| Performance Management | 3 | Valutazioni, 1:1 e obiettivi; One assiste nelle valutazioni | media |
| Payroll / Compensi | 2 | Moduli paghe/spese; per l'Italia elaborazione cedolini nativa n.v. | bassa |
| Time & Attendance | 4 | Punto di forza storico: presenze, turni, ferie | alta |
| AI features | 4 | Agente One (esegue azioni, report, policy da prompt), acquisizione YepCode per integrazioni via MCP | alta |
| Mobile experience | 3 | App per dipendenti ampiamente usata; recensioni positive su facilità d'uso | media |
| Integrazioni principali | 3 | 50+ integrazioni (Slack, HubSpot, Jira, LinkedIn Jobs); integrazioni agentiche in arrivo | media |
| Compliance (GDPR, Italia) | 3 | Presenza commerciale in Italia, eventi su incentivi; ricerca partner per il mercato italiano | media |

### TeamSystem HR

| Area | Punt. | Nota | Confidenza |
|---|:-:|---|---|
| ATS / Recruiting | 3 | Recruiting end-to-end con ARS (Application Ranking System), CV matching e Soft Skills matching AI | alta |
| Onboarding | 3 | Portale HR e anagrafica/organizzazione nella suite | media |
| Performance Management | 3 | Modulo Sviluppo HR (valutazioni, competenze) | media |
| Payroll / Compensi | 4 | Service Paghe e prodotti per consulenti del lavoro: copertura paghe italiana nativa | alta |
| Time & Attendance | 4 | Presenze, turni, timesheet | alta |
| AI features | 3 | Due agenti virtuali HR con AI generativa (amministrativi e dipendenti), TS AI Agent | media |
| Mobile experience | 3 | App mobile nella suite | media |
| Integrazioni principali | 3 | Ecosistema TeamSystem (ERP, contabilità, studi), TS ID e servizi di integrazione | media |
| Compliance (GDPR, Italia) | 4 | Nativo italiano, contenuti su D.Lgs. 96/2026 e normativa lavoro | alta |

### Inrecruiting (Zucchetti)

| Area | Punt. | Nota | Confidenza |
|---|:-:|---|---|
| ATS / Recruiting | 4 | ATS specializzato per aziende e agenzie; Capterra IT 4,3/5 su 50 recensioni | alta |
| Onboarding | 2 | Integrazione con Welcomin (preboarding Zucchetti) dal 03/2026 | alta |
| Performance Management | 1 | Non nell'ATS; disponibile nella suite Zucchetti HR | media |
| Payroll / Compensi | 1 | Non nell'ATS; paghe Zucchetti nella suite | media |
| Time & Attendance | 1 | Non nell'ATS; presenze Zucchetti nella suite | media |
| AI features | 3 | Conversa PreScreen (pre-colloqui AI voce/testo, 46 lingue); in arrivo Inda Interview Summary e ricerca in linguaggio naturale | alta |
| Mobile experience | 3 | Candidatura e colloqui da mobile; WhatsApp Business in arrivo | media |
| Integrazioni principali | 3 | Ecosistema Zucchetti, multiposting, WhatsApp in arrivo | media |
| Compliance (GDPR, Italia) | 4 | Nativo italiano, gruppo Zucchetti | alta |

### Teamtailor

| Area | Punt. | Nota | Confidenza |
|---|:-:|---|---|
| ATS / Recruiting | 4 | ATS e employer branding: career site drag-and-drop, talent pool, 250+ funzioni, utenti e annunci illimitati | alta |
| Onboarding | 2 | Nuova esperienza di onboarding nativa (2025) | media |
| Performance Management | 0 | Non offerto | media |
| Payroll / Compensi | 0 | Non offerto | media |
| Time & Attendance | 0 | Non offerto | media |
| AI features | 3 | Co-pilot (OpenAI): annunci, riassunto CV, screening per criteri, ritrovare talenti, Ask Co-pilot, report da descrizione; career site leggibili da agenti AI | alta |
| Mobile experience | 3 | App e messaggistica, WhatsApp verso i candidati | media |
| Integrazioni principali | 4 | Marketplace di integrazioni ampio, aggiornamenti trimestrali | media |
| Compliance (GDPR, Italia) | 3 | GDPR forte; localizzazione italiana presente, specificità normative italiane limitate | bassa |

### nCore HR

| Area | Punt. | Nota | Confidenza |
|---|:-:|---|---|
| ATS / Recruiting | 4 | Recruiting automation per volumi: 13 lingue, oltre 27.000 CV al giorno, fino al 60% di attività non-core automatizzate | alta |
| Onboarding | 1 | Non è il focus | bassa |
| Performance Management | 0 | Non offerto | media |
| Payroll / Compensi | 0 | Non offerto | media |
| Time & Attendance | 0 | Non offerto | media |
| AI features | 3 | Agente Claire, linguaggio inclusivo negli annunci, AI Soft Skills Fit, ranking AI | alta |
| Mobile experience | 2 | n.v.; recensioni: mancano velocità video e monitoraggio funnel | bassa |
| Integrazioni principali | 3 | Integrabile con software aziendali, multiposting (giudicato laborioso da un recensore) | media |
| Compliance (GDPR, Italia) | 3 | Italiano, focus bias e inclusività | media |

### Altamira HRM

| Area | Punt. | Nota | Confidenza |
|---|:-:|---|---|
| ATS / Recruiting | 3 | Altamira Recruiting: CV database, screening automatico, career site, multiposting; parsing e matching Textkernel | alta |
| Onboarding | 3 | Suite con workflow e firma elettronica | media |
| Performance Management | 3 | Altamira Performance (9-box, competenze) | media |
| Payroll / Compensi | 1 | Integrazione con sistemi paghe esterni via API/webhook/flat file | media |
| Time & Attendance | 2 | n.v. come modulo nativo | bassa |
| AI features | 2 | CV parsing, matching, ricerca semantica (Textkernel); AI in estensione ad altri moduli | media |
| Mobile experience | 3 | App nativa Altamira HRMobile | media |
| Integrazioni principali | 3 | REST API, webhook, flat file verso payroll, CRM, ERP; LMS nella suite | media |
| Compliance (GDPR, Italia) | 4 | Italiano, configurabile, attenzione GDPR nel recruiting | media |

## Manutenzione

- Aggiornare almeno **ogni trimestre** e ogni volta che il sistema di monitoring (`04`) segnala un rilascio rilevante.
- Una modifica di punteggio va fatta nel CSV lungo (`feature-matrix.csv`) con fonte e confidenza. Il CSV sintetico va rigenerato da quello lungo.
- Competitor da aggiungere alla prossima revisione: **Jet HR** (crescita social più alta della settimana W49), **Zucchetti HR Infinity** come suite (oggi è rappresentata solo tramite Inrecruiting).
