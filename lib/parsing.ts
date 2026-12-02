// Funzioni pure di parsing, condivise tra script di build e app.

export interface PromptEstratto {
  system: string;
  user: string;
}

/** Estrae il primo blocco ``` dopo "## System prompt" e dopo "## Messaggio utente". */
export function estraiPrompt(md: string, opz: { opzionale?: boolean } = {}): PromptEstratto {
  const blocco = (titolo: RegExp): string | null => {
    const m = md.match(titolo);
    if (!m || m.index === undefined) return null;
    const resto = md.slice(m.index + m[0].length);
    const b = resto.match(/```[a-z]*\n([\s\S]*?)\n```/);
    return b ? b[1] : null;
  };
  const system = blocco(/^##\s+System prompt.*$/im);
  const user = blocco(/^##\s+Messaggio utente.*$/im);
  if (!system || !user) {
    if (opz.opzionale) return { system: system ?? "", user: user ?? "" };
    throw new Error("Prompt senza sezioni '## System prompt' e '## Messaggio utente' con blocco ```");
  }
  return { system, user };
}

/** Sostituisce {{chiave}} nel template; le righe "# ..." di commento dopo un segnaposto vengono tolte. */
export function compila(template: string, valori: Record<string, string>): string {
  const senzaCommenti = template
    .split("\n")
    .filter((r) => !/^#\s/.test(r))
    .join("\n");
  return senzaCommenti.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_, k: string) => {
    if (!(k in valori)) throw new Error(`Segnaposto mancante nel prompt: {{${k}}}`);
    return valori[k];
  });
}

/** Parser CSV RFC 4180 (virgolette, virgole e a capo nei campi). */
export function parseCsv(testo: string): string[][] {
  const righe: string[][] = [];
  let riga: string[] = [];
  let campo = "";
  let inVirgolette = false;
  for (let i = 0; i < testo.length; i++) {
    const c = testo[i];
    if (inVirgolette) {
      if (c === '"' && testo[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') inVirgolette = false;
      else campo += c;
    } else if (c === '"') inVirgolette = true;
    else if (c === ",") {
      riga.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && testo[i + 1] === "\n") i++;
      riga.push(campo);
      righe.push(riga);
      riga = [];
      campo = "";
    } else campo += c;
  }
  if (campo !== "" || riga.length) {
    riga.push(campo);
    righe.push(riga);
  }
  return righe.filter((r) => !(r.length === 1 && r[0] === ""));
}
