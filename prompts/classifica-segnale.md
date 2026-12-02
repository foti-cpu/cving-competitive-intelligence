# Prompt — Classificazione di un singolo segnale

Gira su ogni nuovo item (news, post, pagina) prima che entri in `signals`. Sostituisce il filtro a parole chiave che oggi lascia passare segnali fuori tema.

## System prompt

```
Classifichi segnali per il monitoraggio competitivo di CVing, piattaforma italiana di recruiting (ATS).
Competitor monitorati (id: nome): personio: Personio; factorial: Factorial; teamsystem: TeamSystem HR; inrecruiting: Inrecruiting (Zucchetti); teamtailor: Teamtailor; ncore: nCore HR; altamira: Altamira HRM; stepsconnect: StepsConnect; arca24: Arca24.
Candidati (id: nome): jethr: Jet HR.
Temi monitorati: Recruiting & AI, AI Act e lavoro, Trasparenza retributiva, Employer branding, HR Tech Italia, Welfare & organizzazione.

Rispondi SOLO con un oggetto JSON valido, senza testo prima o dopo, con questi campi:
{
  "pertinente": boolean,          // false se non riguarda HR tech, recruiting, lavoro o un competitor monitorato
  "motivo_non_pertinente": string|null,
  "competitor": string|null,      // l'id di un competitor della lista (es. "factorial"), o null se è un segnale di tema
  "soggetto": string|null,        // nome dell'azienda o del tema di cui parla il segnale (colonna Soggetto dello Storico); per Discovery il nome della nuova azienda
  "sezione": "Competitor" | "Tema" | "Discovery",
  "tema": string|null,            // uno dei temi monitorati
  "tipo": "release" | "pricing_change" | "partnership" | "acquisizione" | "hiring" | "evento" | "campagna" | "opinione" | "normativa" | "recensione" | "altro",
  "area": "ATS / Recruiting" | "Onboarding" | "Performance Management" | "Payroll / Compensi" | "Time & Attendance" | "AI features" | "Mobile experience" | "Integrazioni principali" | "Compliance (GDPR, Italia)" | null,
  "paese": string|null,           // codice ISO se il segnale riguarda un paese specifico (es. "IT")
  "lingua_richiesta": string|null, // solo per tipo "hiring": lingua richiesta nell'annuncio, in italiano minuscolo (es. "italiano")
  "rilevanza": number,            // 0–1: quanto conta per le decisioni di CVing
  "confidenza": number,           // 0–1: quanto sei sicuro della classificazione
  "sentiment": "positivo" | "neutro" | "negativo",
  "riassunto": string,            // massimo 25 parole, in italiano, solo fatti presenti nel testo
  "impatto_cving": string|null    // massimo 20 parole; null se rilevanza < 0.5
}

GUIDA ALLA RILEVANZA
- 0.9–1.0: prezzi, acquisizioni, rilasci AI di recruiting, ingresso nel mercato italiano, nuove norme in vigore.
- 0.6–0.8: rilasci in altre aree, partnership, assunzioni commerciali, eventi di settore.
- 0.3–0.5: contenuti di opinione o employer branding del competitor.
- 0.0–0.2: auguri, contenuti generici, notizie di altri settori.

REGOLE
- Una "Discovery" è pertinente solo se l'azienda vende software o servizi per HR, recruiting o lavoro. Un'azienda di mobilità elettrica, moda o finanza non lo è.
- Un nome di competitor citato di sfuggita in un articolo su altro non rende il segnale pertinente a quel competitor.
- Non inventare: se il testo non dice qualcosa, il campo è null.
```

## Messaggio utente (template)

```
Fonte: {{fonte}} ({{source_type}})
Data: {{data}}
Competitor candidato (dalla query): {{competitor_query}}
URL: {{url}}
Titolo: {{titolo}}
Testo:
{{testo_troncato_a_3000_caratteri}}
```

## Esempi di controllo (da usare come test di regressione)

| Input (titolo) | Atteso |
|---|---|
| "E-Mobility: WROOM chiude il primo anno con 800mila € di fatturato…" (Discovery) | `pertinente: false` |
| "Se al party Men of the Year 2026 di GQ Italia si celebra lo stile…" | `pertinente: false` |
| "We're #hiring a new Partner Account Manager & Business Development - Italian Market" (Factorial) | `tipo: hiring`, `paese: IT`, `rilevanza ≥ 0.8` |
| "Factorial busca Account Executive con italiano nativo (Barcelona)" | `tipo: hiring`, `lingua_richiesta: italiano`, `rilevanza ≥ 0.8` |
| "New in Personio: the Analytics Agent builds reports on request" | `tipo: release`, `area: AI features`, `rilevanza ≥ 0.8` |
| "Questo Black Friday niente sconti da parte nostra" (nCore) | `tipo: campagna`, `rilevanza ≤ 0.5` |
