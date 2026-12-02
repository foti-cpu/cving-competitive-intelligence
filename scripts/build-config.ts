// Genera lib/generated/config.json da config/*.yaml, prompts/*.md e data/feature-matrix.csv.
// I file in config/, prompts/ e data/ restano la fonte di verità: l'app legge solo il JSON generato,
// così su Vercel non servono letture dal filesystem a runtime.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import { estraiPrompt, parseCsv } from "../lib/parsing.ts";

const leggi = (p: string) => readFileSync(p, "utf8");

const competitors = parseYaml(leggi("config/competitors.yaml"));
const sources = parseYaml(leggi("config/sources.yaml"));
const alerts = parseYaml(leggi("config/alerts.yaml"));

const prompts = {
  classifica: estraiPrompt(leggi("prompts/classifica-segnale.md")),
  riassunto: estraiPrompt(leggi("prompts/riassunto-novita.md")),
  report: estraiPrompt(leggi("prompts/05-report-settimanale.md")),
  sentiment: estraiPrompt(leggi("prompts/sentiment-voc.md"), { opzionale: true }),
};

const righe = parseCsv(leggi("data/feature-matrix.csv"));
const [intestazione, ...dati] = righe;
const featureMatrix = dati
  .filter((r) => r.length === intestazione.length)
  .map((r) => Object.fromEntries(intestazione.map((h, i) => [h, r[i]])));

// Gli URL con "# verificare" in competitors.yaml non vanno attivati finché qualcuno non li conferma.
const urlDaVerificare = leggi("config/competitors.yaml")
  .split("\n")
  .filter((r) => /#.*\bverificare\b/i.test(r))
  .map((r) => r.match(/https?:\/\/[^\s#]+/)?.[0])
  .filter((u): u is string => Boolean(u));

const out = { urlDaVerificare, competitors, sources, alerts, prompts, featureMatrix, generatoIl: new Date().toISOString() };
mkdirSync("lib/generated", { recursive: true });
writeFileSync("lib/generated/config.json", JSON.stringify(out, null, 2));
console.log(
  `config generata: ${competitors.competitors.length} competitor, ${featureMatrix.length} righe matrice, ${Object.keys(prompts).length} prompt`,
);
