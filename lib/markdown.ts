// Markdown → HTML per il report. Il testo nasce da notizie esterne passate al modello:
// l'HTML grezzo viene mostrato come testo e i link sono ammessi solo se http(s).
import { Marked } from "marked";

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const marked = new Marked({
  gfm: true,
  renderer: {
    html({ text }) {
      return escape(text);
    },
    link({ href, tokens }) {
      const testo = this.parser.parseInline(tokens);
      return /^https?:\/\//i.test(href)
        ? `<a href="${escape(href)}" target="_blank" rel="noopener noreferrer">${testo}</a>`
        : testo;
    },
    image({ text }) {
      return escape(text);
    },
  },
});

export function markdownHtml(md: string): string {
  return marked.parse(md, { async: false }) as string;
}
