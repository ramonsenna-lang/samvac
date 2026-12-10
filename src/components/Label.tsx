import type { CSSProperties } from 'react';
import type { LabelDraft, PrintProfile } from '../lib/types';
import { colorHex } from '../lib/types';
import { LABEL_FONT, fitLabel, labelMetrics } from '../lib/fit';
import type { FieldKey } from '../lib/fit';

interface Props {
  data: LabelDraft;
  profile: Pick<PrintProfile, 'labelWidth' | 'labelHeight'>;
  style?: CSSProperties;
  className?: string;
  /** Desloca só o conteúdo, em mm (positivo desce). O contorno da etiqueta não se move. */
  shiftY?: number;
}

/** Etiqueta em milímetros reais. A escala da prévia é aplicada pelo contêiner, nunca aqui. */
export function Label({ data, profile, style, className, shiftY = 0 }: Props) {
  const m = labelMetrics(profile);
  const fit = fitLabel(data, profile);
  const bg = colorHex(data.color);
  const line = (key: FieldKey, cls: string) => {
    const f = fit[key];
    if (!f.text) return null;
    const content =
      key === 'lot' ? (
        <>
          <b>L:</b>
          {data.lot}
        </>
      ) : (
        f.text
      );
    return (
      <div
        className={`lbl-line ${cls}${key === 'lot' ? ' lbl-keep' : ''}`}
        style={{ fontSize: `${f.pt}pt`, lineHeight: `${m.lineMm}mm`, height: `${m.lineMm}mm` }}
      >
        {key === 'vaccine' && bg ? (
          <span className="lbl-hl" style={{ background: bg, padding: `0 ${m.highlightPadX}mm` }}>
            {content}
          </span>
        ) : (
          content
        )}
      </div>
    );
  };
  return (
    <div
      className={`lbl ${className ?? ''}`}
      style={{
        width: `${profile.labelWidth}mm`,
        height: `${profile.labelHeight}mm`,
        padding: `${m.padY}mm ${m.padX}mm`,
        fontFamily: LABEL_FONT,
        ...style,
      }}
    >
      {/* transform, e não top: o navegador arredonda top para pixels inteiros (0,26 mm) no texto. */}
      <div className="lbl-content" style={shiftY ? { transform: `translateY(${shiftY}mm)` } : undefined}>
        {line('vaccine', 'lbl-vac')}
        {line('lot', 'lbl-lot')}
        {line('lab', 'lbl-lab')}
        {line('unit', 'lbl-unit')}
      </div>
    </div>
  );
}
