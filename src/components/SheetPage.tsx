import type { PrintProfile } from '../lib/types';
import type { PlacedLabel } from '../lib/layout';
import { capacity, cellOrigin, columnOffsetY, crossSpan, fmt, testRows } from '../lib/profiles';
import { Label } from './Label';

interface Props {
  profile: PrintProfile;
  labels: PlacedLabel[];
  /** preview: contornos e números; print: só as etiquetas; test: contornos e marcações. */
  mode: 'preview' | 'print' | 'test';
  /** Na prévia da primeira folha: posição inicial escolhida (1-based) e callback de escolha. */
  startPosition?: number;
  onPickStart?: (position: number) => void;
  pageNumber?: number;
}

/**
 * Uma folha com a mesma geometria em milímetros para prévia, teste e impressão.
 * A altura útil é 1 mm menor que o papel para evitar páginas em branco extras na impressão;
 * as posições das etiquetas não mudam por isso.
 */
export function SheetPage({ profile: p, labels, mode, startPosition, onPickStart, pageNumber }: Props) {
  const total = capacity(p);
  const byPos = new Map(labels.map((l) => [l.position, l]));
  const crossRows = testRows(p);
  const cells = [];
  for (let i = 0; i < total; i++) {
    const { x, y } = cellOrigin(p, i);
    const placed = byPos.get(i);
    const row = Math.floor(i / p.columns);
    const col = i % p.columns;
    // Coluna física da folha: vale também em folhas parciais e nas páginas seguintes.
    const shiftY = columnOffsetY(p, col);
    const style = { left: `${x}mm`, top: `${y}mm`, width: `${p.labelWidth}mm`, height: `${p.labelHeight}mm` };

    if (mode === 'test') {
      cells.push(
        <div key={i} className={`cell cell-test${crossRows.includes(row) ? ' cell-edge' : ''}`} style={style}>
          <div className="test-content" style={shiftY ? { transform: `translateY(${shiftY}mm)` } : undefined}>
            {crossRows.includes(row) ? (
              <>
                <span className="test-id">
                  Coluna {col + 1}
                  <br />
                  Linha {row + 1}
                </span>
                <span className="test-cross" />
                <span className="test-id">
                  Posição {i + 1}
                  {shiftY !== 0 && (
                    <>
                      <br />
                      {shiftY > 0 ? '+' : '-'}
                      {fmtStep(Math.abs(shiftY))} mm
                    </>
                  )}
                </span>
              </>
            ) : (
              <span className="cell-num">{i + 1}</span>
            )}
          </div>
        </div>,
      );
      continue;
    }

    if (placed) {
      cells.push(
        <Label
          key={i}
          data={placed.record}
          profile={p}
          className={`cell ${mode === 'preview' ? 'cell-filled' : ''}`}
          style={{ position: 'absolute', ...style }}
          shiftY={shiftY}
        />,
      );
      continue;
    }

    if (mode === 'preview') {
      const skipped = startPosition !== undefined && i + 1 < startPosition;
      const isStart = startPosition !== undefined && i + 1 === startPosition;
      const content = <span className="cell-num">{i + 1}</span>;
      cells.push(
        onPickStart ? (
          <button
            key={i}
            type="button"
            className={`cell cell-empty${skipped ? ' cell-skipped' : ''}${isStart ? ' cell-start' : ''}`}
            style={style}
            onClick={() => onPickStart(i + 1)}
            aria-label={`Começar na posição ${i + 1}${skipped ? ' (posição já usada)' : ''}`}
            aria-pressed={isStart}
          >
            {content}
          </button>
        ) : (
          <div key={i} className={`cell cell-empty${skipped ? ' cell-skipped' : ''}`} style={style}>
            {content}
          </div>
        ),
      );
    }
  }

  return (
    <div
      className={`sheet sheet-${mode}`}
      style={{ width: `${p.paperWidth}mm`, height: `${p.paperHeight - 1}mm` }}
      aria-label={pageNumber ? `Folha ${pageNumber}` : undefined}
    >
      {mode === 'test' && <TestMarks p={p} />}
      {cells}
    </div>
  );
}

function fmtStep(n: number): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function TestMarks({ p }: { p: PrintProfile }) {
  const first = cellOrigin(p, 0);
  const last = cellOrigin(p, capacity(p) - 1);
  const right = last.x + p.labelWidth;
  const bottom = last.y + p.labelHeight;
  const tick = 4;
  // Linhas de referência que avançam para a margem, nos limites da grade.
  const marks = [
    { left: first.x, top: first.y - tick - 1, w: 0, h: tick },
    { left: first.x - tick - 1, top: first.y, w: tick, h: 0 },
    { left: right, top: first.y - tick - 1, w: 0, h: tick },
    { left: right + 1, top: first.y, w: tick, h: 0 },
    { left: first.x, top: bottom + 1, w: 0, h: tick },
    { left: first.x - tick - 1, top: bottom, w: tick, h: 0 },
    { left: right, top: bottom + 1, w: 0, h: tick },
    { left: right + 1, top: bottom, w: tick, h: 0 },
  ];
  return (
    <>
      {marks.map((m, i) => (
        <div
          key={i}
          className="test-tick"
          style={{
            left: `${m.left}mm`,
            top: `${m.top}mm`,
            width: m.w ? `${m.w}mm` : 0,
            height: m.h ? `${m.h}mm` : 0,
          }}
        />
      ))}
      <div className="test-caption" style={{ top: `${Math.max(1, first.y - 9)}mm` }}>
        SAMVAC · Teste de alinhamento · {p.name}
      </div>
      {p.rows > 1 && (
        <div className="test-caption" style={{ top: `${Math.min(bottom + 2.5, p.paperHeight - 8)}mm` }}>
          Confira a escala: da cruz da linha 1 à cruz da linha {p.rows}, na mesma coluna, devem dar {fmt(crossSpan(p))} mm.
        </div>
      )}
    </>
  );
}
