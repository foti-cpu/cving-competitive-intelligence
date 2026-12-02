import { config } from "@/lib/config.ts";

export default function Matrice() {
  const righe = config.featureMatrix;
  const aree = [...new Set(righe.map((r) => r.area))];
  const comp = [...new Set(righe.map((r) => r.competitor))];
  const cella = (c: string, a: string) => righe.find((r) => r.competitor === c && r.area === a);

  return (
    <>
      <h1>Feature matrix</h1>
      <p className="sub">
        Scala 0–4 da data/feature-matrix.csv (fonte di verità). Passa sopra una cella per nota, fonte e confidenza. La riga
        CVing va compilata con il team prodotto: finché è vuota, la regola di alert “rilascio in area debole” non scatta.
      </p>
      <div className="tab">
        <table>
          <thead>
            <tr>
              <th>Competitor</th>
              {aree.map((a) => (
                <th key={a}>{a}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {comp.map((c) => (
              <tr key={c}>
                <td>{c}</td>
                {aree.map((a) => {
                  const x = cella(c, a);
                  const n = x?.punteggio_0_4 ?? "";
                  const numerico = /^[0-4]$/.test(n);
                  return (
                    <td
                      key={a}
                      className={numerico ? `cella-matrice p${n}` : "piccolo"}
                      title={x ? `${x.nota}\nFonte: ${x.fonte || "n.d."}\nConfidenza: ${x.confidenza || "n.d."}` : ""}
                    >
                      {numerico ? n : n || <span className="muto">–</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
