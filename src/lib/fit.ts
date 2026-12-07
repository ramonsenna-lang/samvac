import type { LabelDraft, PrintProfile } from './types';

/** Fonte sem serifa usada na etiqueta (igual na prévia, no teste e na impressão). */
export const LABEL_FONT = "Arial, 'Helvetica Neue', Helvetica, 'Liberation Sans', sans-serif";

const PT_TO_MM = 25.4 / 72;
const MM_TO_PX = 96 / 25.4;
const LINE_FACTOR = 1.08;

export interface LabelMetrics {
  padX: number; // mm
  padY: number; // mm
  basePt: number;
  lineMm: number;
  highlightPadX: number; // mm
}

export function labelMetrics(p: Pick<PrintProfile, 'labelWidth' | 'labelHeight'>): LabelMetrics {
  const padY = Math.min(0.6, p.labelHeight * 0.05);
  const padX = Math.min(1.3, p.labelWidth * 0.03);
  const basePt = Math.min(7.5, (p.labelHeight - 2 * padY) / 4 / LINE_FACTOR / PT_TO_MM);
  return { padX, padY, basePt, lineMm: basePt * LINE_FACTOR * PT_TO_MM, highlightPadX: 0.7 };
}

let ctx: CanvasRenderingContext2D | null = null;
function measureMm(text: string, style: string, pt: number): number {
  if (!ctx) {
    const c = document.createElement('canvas');
    ctx = c.getContext('2d');
  }
  if (!ctx) return text.length * pt * PT_TO_MM * 0.6;
  const px = pt * PT_TO_MM * MM_TO_PX;
  ctx.font = `${style} ${px}px ${LABEL_FONT}`;
  return ctx.measureText(text).width / MM_TO_PX;
}

export type FieldKey = 'vaccine' | 'lot' | 'lab' | 'unit';

export interface LineFit {
  text: string;
  pt: number;
  shrunk: boolean;
  overflow: boolean;
}

export type LabelFit = Record<FieldKey, LineFit>;

const STYLES: Record<FieldKey, string> = {
  vaccine: 'italic bold',
  lot: 'bold',
  lab: 'bold',
  unit: 'italic bold',
};

const MIN_PT: Record<FieldKey, number> = { vaccine: 5, lot: 4, lab: 5, unit: 5 };

export function lineText(d: LabelDraft, key: FieldKey): string {
  if (key === 'lot') return d.lot ? `L:${d.lot}` : '';
  return d[key];
}

/** Reduz a fonte de cada linha até caber na largura útil. O lote nunca é cortado. */
export function fitLabel(d: LabelDraft, p: Pick<PrintProfile, 'labelWidth' | 'labelHeight'>): LabelFit {
  const m = labelMetrics(p);
  const out = {} as LabelFit;
  (Object.keys(STYLES) as FieldKey[]).forEach((key) => {
    const text = lineText(d, key);
    let avail = p.labelWidth - 2 * m.padX - 0.2;
    if (key === 'vaccine' && d.color) avail -= 2 * m.highlightPadX;
    let pt = m.basePt;
    let w = text ? measureMm(text, STYLES[key], pt) : 0;
    if (w > avail) {
      pt = Math.max(MIN_PT[key], Math.floor(((pt * avail) / w) * 10) / 10);
      w = measureMm(text, STYLES[key], pt);
    }
    out[key] = { text, pt, shrunk: pt < m.basePt - 0.01, overflow: w > avail + 0.05 };
  });
  return out;
}

const FIELD_NAMES: Record<FieldKey, string> = {
  vaccine: 'Nome da vacina',
  lot: 'Lote',
  lab: 'Laboratório',
  unit: 'Unidade de saúde',
};

export function fitWarnings(fit: LabelFit): string[] {
  const msgs: string[] = [];
  (Object.keys(fit) as FieldKey[]).forEach((k) => {
    const f = fit[k];
    if (f.overflow) {
      msgs.push(
        k === 'lot'
          ? 'O lote não cabe na largura da etiqueta mesmo com a fonte mínima. Ele será impresso completo, em fonte reduzida, e pode encostar na borda: confira na impressão de teste.'
          : `${FIELD_NAMES[k]} não cabe na etiqueta e será cortado. Abrevie o texto.`,
      );
    } else if (f.shrunk) {
      msgs.push(`${FIELD_NAMES[k]} foi reduzido para caber na etiqueta.`);
    }
  });
  return msgs;
}
