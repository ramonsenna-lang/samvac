import type { PrintProfile } from '../lib/types';
import type { PlacedLabel } from '../lib/layout';
import { capacity, cellOrigin } from '../lib/profiles';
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
  const cells = [];
  for (let i = 0; i < total; i++) {
    const { x, y } = cellOrigin(p, i);
    const placed = byPos.get(i);
    const row = Math.floor(i / p.columns);
    const col = i % p.columns;
    const edge = row === 0 || row === p.rows - 1 || col === 0 || col === p.columns - 1;
    const style = { left: `${x}mm`, top: `${y}mm`, width: `${p.labelWidth}mm`, height: `${p.labelHeight}mm` };

    if (mode === 'test') {
      cells.push(
        <div key={i} className={`cell cell-test${edge ? ' cell-edge' : ''}`} style={style}>
          {edge ? (
            <span>
              Linha {row + 1} · Col. {col + 1}
              <br />
              Posição {i + 1}
            </span>
          ) : (
            <span className="cell-num">{i + 1}</span>
          )}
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
    </>
  );
}
