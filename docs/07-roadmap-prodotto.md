# 07 — Roadmap di prodotto competitiva

**Orizzonte:** dicembre 2026 → giugno 2028 · **Per:** Product, Management, Sales
**Base:** segnali dello storico W43–W49, feature matrix (`02`), voice of customer (`06`), ricerca web del 2/12/2026.

> Gli obiettivi numerici indicati come "obiettivo proposto" sono punti di partenza da fissare con il team, non previsioni.

## Tesi

Personio, Factorial e TeamSystem vincono come **suite**: paghe, presenze e un ATS "sufficiente" incluso. CVing non vince inseguendole su paghe e presenze. Vince come **specialista del recruiting italiano** in tre modi:
1. **AI dimostrabilmente affidabile.** Il recruiting è ad alto rischio per l'AI Act, con obblighi dal 2 dicembre 2027.
2. **Volumi e territorio**: Recruiting Day, partnership Indeed, 150 filiali Umana.
3. **Si integra con la suite** che il cliente ha già, invece di sostituirla.

## Segnali che guidano le priorità

| Segnale | Fonte | Implicazione |
|---|---|---|
| Gli agenti AI eseguono pezzi di processo: Factorial One, Personio Analytics Agent e Talent Screening Agent, nCore Claire, Inrecruiting Conversa PreScreen | Siti e release note dei vendor, 2025–2026 | L'AI di recruiting di base (riassunto del CV, testo degli annunci) è parità competitiva. Il differenziale si sposta su agenti e spiegabilità. |
| Factorial acquisisce YepCode per integrazioni via MCP; Teamtailor rende le career page leggibili dagli agenti AI | Blog Factorial; product news Teamtailor | Gli agenti di terze parti diventano un canale: bisogna essere raggiungibili da loro. |
| Factorial cerca un Partner Account Manager per l'Italia e manager commerciali DACH; Personio acquisisce Circula e stringe accordi con TUM/AIESEC | LinkedIn (storico W48–W49) | Pressione sul canale partner italiano: il presidio Umana va trasformato in funnel di prodotto. |
| D.Lgs. 96/2026 sulla trasparenza retributiva, in vigore dal 7/6/2026 | Gazzetta Ufficiale n. 125 dell'1/6/2026 | Obbligo già attivo che tocca annunci e processi di selezione: è una funzione ATS vendibile subito. |
| AI Act: obblighi per i sistemi ad alto rischio in ambito lavoro (Allegato III) dal 2/12/2027 | Digital Omnibus sull'AI (Reg. UE 2026/1744) | 12 mesi per arrivare "pronti per l'audit" prima dei concorrenti. |
| I clienti delle suite lamentano report rigidi, supporto lento e aumenti di prezzo | G2, Capterra, GetApp (`06`) | Spazio per analytics di recruiting flessibili e per un servizio italiano misurabile. |

---

## Quick wins (0–3 mesi)

### Q1 — Kit trasparenza retributiva nell'ATS
- **Cosa:** campo fascia retributiva obbligatorio e pubblicato negli annunci e sui job board; blocco delle domande sulla retribuzione pregressa nei moduli di candidatura; storico esportabile delle offerte (ruolo, fascia, offerta, genere aggregato).
- **Perché:** il D.Lgs. 96/2026 è in vigore dal 7 giugno 2026. TeamSystem ne fa già contenuto; il tema "Trasparenza retributiva" nello storico ha avuto un picco in W46 (18 notizie) e resta sopra la media.
- **Impatto atteso:** argomento commerciale immediato su clienti e prospect, riduzione del rischio di non conformità per i clienti. *Obiettivo proposto:* 80% degli annunci pubblicati con fascia entro 3 mesi dal rilascio.

### Q2 — "Come usiamo l'AI" e spiegazione del punteggio
- **Cosa:** pagina pubblica e in-app con una scheda per ogni funzione AI (cosa fa, dati usati, dove decide la persona, cosa non facciamo). Accanto a ogni punteggio di matching, le 3 ragioni principali.
- **Perché:** Personio attacca l'AI "chatbot" e dichiara per ogni funzione il fornitore e i dati; nCore e Altamira usano lo stesso messaggio etico di CVing. Lo SWOT interno indica come debolezza una comunicazione sull'AI meno visibile e una trasparenza algoritmica da rafforzare.
- **Impatto atteso:** chiude il gap di percezione sull'AI e prepara la documentazione AI Act (S1). *Obiettivo proposto:* indicatore "Fiducia nell'AI" ≥ 60% (metrica `ai_trust` in `03`).

### Q3 — Assistente per gli annunci
- **Cosa:** generazione e revisione dell'annuncio con controllo del linguaggio inclusivo e suggerimento della fascia retributiva (collegato a Q1).
- **Perché:** è parità competitiva: Teamtailor Co-pilot (annunci e modifiche del testo), nCore (linguaggio inclusivo), Factorial.
- **Impatto atteso:** toglie un'obiezione in demo; meno tempo per pubblicare un annuncio.

### Q4 — Riassunto del CV e screening per criteri, con motivazione
- **Cosa:** riassunto del CV rispetto all'annuncio; il recruiter definisce i criteri e l'AI indica per ognuno "soddisfatto / non soddisfatto / non chiaro", con la frase del CV che lo dimostra.
- **Perché:** Teamtailor (screening per criteri), Personio (Talent Screening Agent), Factorial (riassunti istantanei). La motivazione con evidenza è ciò che distingue CVing (human-in-the-loop).
- **Impatto atteso:** *Obiettivo proposto:* −30% del tempo dalla candidatura alla shortlist nei clienti con alti volumi.

### Q5 — Anti-ghosting: aggiornamenti al candidato e promemoria all'azienda
- **Cosa:** messaggi automatici di stato al candidato a ogni cambio di fase; promemoria all'azienda cliente se un candidato attende un feedback da oltre N giorni; nuovo indicatore "tempo medio di feedback".
- **Perché:** lo SWOT segnala il ghosting post-colloquio come debolezza non misurata; Teamtailor investe nella candidate experience (messaggi, WhatsApp).
- **Impatto atteso:** migliore reputazione verso i candidati e dato commerciale ("le aziende CVing rispondono in X giorni").

### Q6 — Career page leggibili da motori e agenti AI
- **Cosa:** dati strutturati degli annunci (schema JobPosting) e un feed aperto delle offerte.
- **Perché:** Teamtailor dichiara che le sue career page funzionano con ChatGPT, Claude, Perplexity e Comet. I candidati cercano lavoro anche tramite assistenti AI.
- **Impatto atteso:** più traffico organico sulle career page dei clienti con uno sforzo basso.

## Iniziative medie (3–9 mesi)

### M1 — Pre-screening conversazionale per i grandi volumi
- **Cosa:** pre-colloquio guidato via chat (poi voce) con domande definite dal recruiter, domande di approfondimento e una sintesi strutturata; integrato nei Recruiting Day.
- **Perché:** Inrecruiting Conversa PreScreen (voce e testo, 46 lingue), nCore Claire, agenti Factorial per lo screening. È il terreno dei grandi volumi, dove CVing ha la partnership Indeed e i Recruiting Day.
- **Impatto atteso:** più candidati valutati per recruiter; *obiettivo proposto:* tempo alla shortlist < 48 ore sugli annunci ad alto volume.
- **Vincolo:** è un sistema ad alto rischio per l'AI Act. Si progetta con S1: nessuna esclusione automatica, decisione sempre umana, log delle conversazioni.

### M2 — WhatsApp Business per i candidati
- **Cosa:** invio di aggiornamenti, promemoria dei colloqui e link al pre-screening su WhatsApp, con consenso.
- **Perché:** Inrecruiting lo ha in arrivo, Teamtailor lo offre già. Per i profili operativi e le assunzioni massive l'email rende poco.
- **Impatto atteso:** più presenze ai colloqui e ai Recruiting Day; meno abbandoni.

### M3 — Analytics di recruiting configurabili e "chiedi ai tuoi dati"
- **Cosa:** report di selezione personalizzabili (funnel, fonti, time-to-hire, tempo di feedback, esiti per annuncio) e domande in linguaggio naturale in italiano.
- **Perché:** Personio ha lanciato l'Analytics Agent (ottobre 2026) e Teamtailor crea grafici da una descrizione. La reportistica rigida è il primo pain point dei clienti Personio e Factorial (`06`); a nCore manca il monitoraggio del funnel.
- **Impatto atteso:** argomento contro le suite nelle trattative mid-market; *obiettivo proposto:* adozione ≥ 40% degli account attivi a 90 giorni (`feature_adoption`).

### M4 — Funnel unico Umana ↔ CVing
- **Cosa:** passaggio tracciato di candidati e aziende tra le filiali Umana e CVing, con regole di consenso, attribuzione e un cruscotto condiviso.
- **Perché:** lo SWOT dice che CVing e Umana operano ancora come canali paralleli. Factorial e Personio stanno costruendo canali partner; CVing ce l'ha già ma non lo misura.
- **Impatto atteso:** lead e candidati in più senza costi di acquisizione; *obiettivo proposto:* misurare il flusso entro 3 mesi e poi fissare un target trimestrale.

### M5 — Fasce retributive per ruolo e CCNL
- **Cosa:** libreria di fasce retributive per ruolo e contratto collettivo da usare negli annunci; report sulle offerte per genere per ruolo, utile alle aziende per la verifica del divario del 5%.
- **Perché:** il D.Lgs. 96/2026 lega la trasparenza alla contrattazione collettiva e fissa la soglia del 5%. Nessuno specialista del recruiting in tabella lo offre.
- **Impatto atteso:** porta CVing nelle conversazioni con HR director e consulenti del lavoro, non solo con i recruiter.

### M6 — Connettori con le suite HR e passaggio all'onboarding
- **Cosa:** integrazioni pronte con Personio, Factorial, TeamSystem e Zucchetti: all'assunzione il candidato passa nella suite con i suoi dati.
- **Perché:** Inrecruiting si integra con Welcomin (preboarding Zucchetti) e Teamtailor ha un marketplace di integrazioni ampio. Le suite inglobano il recruiting: integrarsi rende CVing complementare invece che sostituibile.
- **Impatto atteso:** apre i clienti che hanno già una suite; *obiettivo proposto:* Win Rate contro le suite +10 punti in 2 trimestri.

## Scommesse strategiche (9–18 mesi)

### S1 — Pronti per l'AI Act, con audit esterno, prima del 2 dicembre 2027
- **Cosa:** gestione del rischio, registro delle decisioni, supervisione umana documentata, monitoraggio dei bias, documentazione tecnica e istruzioni per le aziende clienti; audit di una terza parte e pubblicazione della sintesi.
- **Perché:** il recruiting è nell'Allegato III (alto rischio) e gli obblighi si applicano dal 2/12/2027. Lo SWOT segnala che manca un audit formale. I competitor parlano di "AI affidabile" (Personio, nCore, TeamSystem con #bettersoftware) ma nessuno ha ancora un audit pubblico.
- **Impatto atteso:** è il differenziale più difendibile: trasforma il posizionamento etico in un requisito di acquisto. Riduce il rischio per i clienti, che sono a loro volta deployer con obblighi propri.

### S2 — Agente di recruiting CVing, raggiungibile anche da altri agenti
- **Cosa:** un agente che esegue compiti con approvazione (pubblica l'annuncio, invita i candidati al pre-screening, propone la shortlist, pianifica i colloqui) ed espone le stesse azioni come strumenti MCP per gli assistenti AI che il cliente già usa.
- **Perché:** Factorial (One + YepCode con MCP), Personio (agenti), nCore (Claire): nel 2027–2028 il recruiter lavorerà sempre più tramite un assistente. Chi non è raggiungibile dagli agenti diventa invisibile.
- **Impatto atteso:** parità sul trend principale del mercato, con il vincolo human-in-the-loop di S1 come garanzia.

### S3 — Riscoperta dei talenti sul database CVing + Umana
- **Cosa:** suggerire per ogni nuovo annuncio candidati già presenti nel database che hanno dato il consenso, con spiegazione e nuova richiesta di disponibilità.
- **Perché:** lo SWOT indica una base dati candidati non ancora valorizzata; Teamtailor (riscoperta con Co-pilot) e Altamira (database CV segmentato) lo fanno già. Il database di CVing con Umana è un asset che le suite non hanno.
- **Impatto atteso:** meno costi di sourcing e tempi più brevi; nuova linea di valore per i clienti con assunzioni ricorrenti.
- **Vincolo:** consenso GDPR, conservazione limitata e possibilità di opposizione semplice.

### S4 — Matching per competenze con verifica della qualità dell'assunzione
- **Cosa:** matching basato su competenze (non solo parole chiave) e un ciclo di ritorno a 90 giorni: l'azienda indica se l'assunzione funziona e il modello viene verificato su questi esiti.
- **Perché:** lo SWOT segnala una selezione dipendente dalle keyword e l'assenza di dati di retention. Altamira usa competenze e Textkernel, nCore Soft Skills Fit. Nessuno pubblica una verifica sugli esiti.
- **Impatto atteso:** l'unico modo di dimostrare che il matching funziona; dato forte per marketing e per l'audit S1.

---

## Priorità d'insieme

| ID | Iniziativa | Orizzonte | Impatto | Sforzo | Confidenza | Note |
|---|---|---|:-:|:-:|:-:|---|
| Q1 | Kit trasparenza retributiva | 0–3 | Alto | Basso | Alta | Obbligo già in vigore |
| Q2 | Come usiamo l'AI + motivazione del punteggio | 0–3 | Alto | Basso | Alta | Base per S1 |
| Q4 | Riassunto CV e screening con motivazione | 0–3 | Alto | Medio | Alta | Parità + differenziale |
| Q5 | Anti-ghosting | 0–3 | Medio | Basso | Media | Debolezza SWOT |
| Q3 | Assistente annunci | 0–3 | Medio | Basso | Alta | Parità |
| Q6 | Career page per agenti AI | 0–3 | Medio | Basso | Media | |
| M1 | Pre-screening conversazionale | 3–9 | Alto | Alto | Media | Va progettato con S1 |
| M3 | Analytics configurabili | 3–9 | Alto | Medio | Alta | Primo pain point dei clienti delle suite |
| M6 | Connettori suite HR | 3–9 | Alto | Medio | Media | Strategia "complementari" |
| M4 | Funnel Umana ↔ CVing | 3–9 | Alto | Medio | Media | Dipende dall'organizzazione |
| M2 | WhatsApp Business | 3–9 | Medio | Medio | Alta | |
| M5 | Fasce retributive per CCNL | 3–9 | Medio | Alto | Media | Dati CCNL da reperire |
| S1 | AI Act + audit esterno | 9–18 | Molto alto | Alto | Alta | Scadenza 2/12/2027 |
| S2 | Agente CVing + MCP | 9–18 | Alto | Alto | Media | |
| S3 | Riscoperta talenti | 9–18 | Alto | Medio | Media | Vincoli GDPR |
| S4 | Matching per competenze + verifica a 90 giorni | 9–18 | Alto | Alto | Bassa | Richiede dati di esito |

```mermaid
gantt
    title Roadmap competitiva CVing (indicativa)
    dateFormat  YYYY-MM-DD
    axisFormat  %b %y
    section Quick wins
    Q1 Trasparenza retributiva        :q1, 2026-12-15, 45d
    Q2 Come usiamo l'AI               :q2, 2026-12-15, 40d
    Q4 Screening con motivazione      :q4, 2027-01-07, 70d
    Q3 Assistente annunci             :q3, 2027-01-15, 40d
    Q5 Anti-ghosting                  :q5, 2027-02-01, 45d
    Q6 Career page per agenti AI      :q6, 2027-02-15, 30d
    section Iniziative medie
    M3 Analytics configurabili        :m3, 2027-03-15, 150d
    M1 Pre-screening conversazionale  :m1, 2027-04-01, 180d
    M6 Connettori suite HR            :m6, 2027-04-01, 150d
    M4 Funnel Umana-CVing             :m4, 2027-03-15, 120d
    M2 WhatsApp Business              :m2, 2027-05-01, 90d
    M5 Fasce retributive CCNL         :m5, 2027-06-01, 120d
    section Scommesse
    S1 AI Act + audit                 :crit, s1, 2027-03-01, 2027-11-15
    Scadenza AI Act alto rischio      :milestone, ms1, 2027-12-02, 0d
    S2 Agente CVing + MCP             :s2, 2027-09-01, 240d
    S3 Riscoperta talenti             :s3, 2027-10-01, 180d
    S4 Matching + verifica 90 giorni  :s4, 2027-11-01, 210d
```

## Cosa non fare

- **Non costruire paghe e presenze.** È il terreno dove TeamSystem (paghe italiane native) e Factorial (presenze e turni) hanno 4 nella matrice. Meglio integrarsi (M6).
- **Non lanciare video-analisi emotiva o punteggi della personalità.** È contro il posizionamento di CVing e a rischio sotto l'AI Act.
- **Non comunicare "pronti per l'AI Act" prima dell'audit (S1).** Il messaggio senza prova è proprio ciò che Personio sta criticando nel mercato.

## Come misurare l'avanzamento

Ogni iniziativa è collegata alle metriche di `03`: `win_rate_vs` e `encounter_rate` per Q1, M3 e M6; `feature_adoption` per tutto ciò che si rilascia; `ai_trust` per Q2, Q4 e S1; `time_to_parity` per le funzioni di parità (Q3, Q4, M2). Revisione della roadmap ogni trimestre con i dati del sistema di monitoring.
