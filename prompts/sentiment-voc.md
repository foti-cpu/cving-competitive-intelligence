# Prompt — Sentiment e Voice of Customer

Gira una volta al mese sulle recensioni nuove (tabella `reviews`) e sui post LinkedIn dei competitor del mese. Il risultato aggiorna `docs/06-sentiment-voc.md`.

## Passo 1 — Etichettatura di ogni recensione (una chiamata per lotto di 20)

```
Per ogni recensione restituisci una riga JSON:
{"id": ..., "sentiment": "positivo"|"neutro"|"negativo",
 "temi_positivi": [..], "temi_negativi": [..],
 "funzione_mancante": string|null, "dimensione_azienda": string|null}

Usa SOLO questo vocabolario per i temi (aggiungine uno nuovo solo se nessuno si adatta, con prefisso "NUOVO:"):
facilità d'uso, supporto clienti, prezzo, aumenti di prezzo, add-on a pagamento, reportistica, personalizzazione,
bug e stabilità, app mobile, integrazioni, implementazione, payroll, presenze e turni, recruiting/ATS,
funzioni AI, localizzazione italiana, documentazione e formazione, performance management.

Non interpretare oltre il testo. Se la recensione è in un'altra lingua, etichetta in italiano.
```

## Passo 2 — Sintesi per competitor (una chiamata per competitor)

```
Ricevi le etichette del passo 1 per il competitor {{competitor}} (N = {{n}} recensioni, periodo {{periodo}}) e i titoli dei suoi post LinkedIn del mese.

Produci in italiano:
1. Top 5 punti di forza percepiti — con la quota di recensioni che li citano (es. "facilità d'uso: 38%").
2. Top 5 pain point ricorrenti — con la quota.
3. Gap di prodotto evidenti — solo se citati in almeno 3 recensioni o nel 5% del campione.
4. Differenza tra ciò che il competitor comunica (post) e ciò che i clienti percepiscono (recensioni).

Regole: niente citazioni testuali più lunghe di 15 parole; se N < 20, scrivi "campione piccolo: indicativo" in testa.
```

## Passo 3 — Opportunità per CVing (una chiamata finale)

```
Ricevi le sintesi del passo 2 per Personio, Factorial, TeamSystem e Inrecruiting e la feature matrix di CVing.
Indica da 3 a 5 opportunità di differenziazione per un player italiano di recruiting, ordinate per impatto.
Per ognuna: pain point di partenza (con competitor e quota), risposta di CVing (esistente o da costruire), come comunicarla, rischio.
Non proporre funzioni che richiedono di diventare una suite HR completa (paghe, presenze).
```
