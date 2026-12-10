import { useEffect, useState } from 'react';
import { COLUMN_STEP, roundStep } from '../lib/profiles';

function toText(v: number): string {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2, useGrouping: false });
}

/** Ajuste vertical do conteúdo, em mm, para cada coluna física do perfil de papel. */
export function ColumnOffsets({
  values,
  onChange,
  resetKey,
}: {
  values: number[];
  onChange: (next: number[]) => void;
  /** Muda quando o perfil é salvo ou restaurado, para reescrever os campos. */
  resetKey: string;
}) {
  const [texts, setTexts] = useState(() => values.map(toText));
  // Só o perfil salvo reescreve os campos; durante a digitação o texto é de quem digita.
  useEffect(() => setTexts(values.map(toText)), [resetKey, values.length]);

  const setAll = (next: number[]) => {
    setTexts(next.map(toText));
    onChange(next);
  };
  const type = (c: number, text: string) => {
    setTexts(texts.map((t, i) => (i === c ? text : t)));
    const n = text.trim() === '' ? NaN : Number(text.trim().replace(',', '.').replace('\u2212', '-'));
    onChange(values.map((v, i) => (i === c ? n : v)));
  };
  const step = (c: number, dir: 1 | -1) => {
    const base = Number.isFinite(values[c]) ? values[c] : 0;
    setAll(values.map((v, i) => (i === c ? roundStep(base + dir * COLUMN_STEP) : v)));
  };
  const settle = (c: number) => {
    if (Number.isFinite(values[c])) setAll(values.map((v, i) => (i === c ? roundStep(v) : v)));
  };

  return (
    <fieldset className="col-offsets">
      <legend>Ajuste vertical por coluna (mm)</legend>
      <p className="hint">
        Positivo desce o texto inteiro; negativo sobe. Vale só para a coluna escolhida, em todas as páginas. Para um
        desvio igual da primeira à última linha na coluna 2, comece testando +0,5 mm. Se o desvio aumentar ao longo da
        folha, confira antes a escala da impressão e o espaçamento entre linhas.
      </p>
      <div className="col-grid">
        {values.map((v, c) => {
          const id = `col-offset-${c + 1}`;
          return (
            <div key={c} className="col-field">
              <label htmlFor={id}>Coluna {c + 1}</label>
              <div className="col-stepper">
                <button
                  type="button"
                  className="btn btn-sm btn-icon"
                  onClick={() => step(c, -1)}
                  aria-label={`Subir a coluna ${c + 1} em 0,1 mm`}
                >
                  −
                </button>
                <input
                  id={id}
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  value={texts[c] ?? ''}
                  aria-invalid={!Number.isFinite(v)}
                  onChange={(e) => type(c, e.target.value)}
                  onBlur={() => settle(c)}
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                    e.preventDefault();
                    step(c, e.key === 'ArrowUp' ? 1 : -1);
                  }}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-icon"
                  onClick={() => step(c, 1)}
                  aria-label={`Descer a coluna ${c + 1} em 0,1 mm`}
                >
                  +
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="btn btn-sm"
        onClick={() => setAll(values.map(() => 0))}
        disabled={values.every((v) => v === 0)}
      >
        Zerar ajustes por coluna
      </button>
    </fieldset>
  );
}
