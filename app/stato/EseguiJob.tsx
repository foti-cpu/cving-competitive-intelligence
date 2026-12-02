"use client";

import { useState } from "react";

export function EseguiJob({ job, etichetta, settimanale }: { job: string; etichetta: string; settimanale?: boolean }) {
  const [inCorso, setInCorso] = useState(false);
  const [esito, setEsito] = useState<string | null>(null);
  const [errore, setErrore] = useState(false);

  async function esegui() {
    setInCorso(true);
    setEsito(null);
    try {
      const r = await fetch(`/api/run/${job}${settimanale ? "?settimanale=1" : ""}`, { method: "POST" });
      const j = await r.json();
      setErrore(!r.ok);
      setEsito(JSON.stringify(j.esito ?? j.errore ?? j, null, 2));
    } catch (e) {
      setErrore(true);
      setEsito(String(e));
    } finally {
      setInCorso(false);
    }
  }

  return (
    <div>
      <button onClick={esegui} disabled={inCorso}>
        {inCorso ? "In esecuzione…" : etichetta}
      </button>
      {esito && <pre className={errore ? "errore" : ""}>{esito}</pre>}
    </div>
  );
}
