import type { LabelRecord, SheetItem } from './types';

export interface PlacedLabel {
  /** Índice 0-based da posição na folha. */
  position: number;
  record: LabelRecord;
}

export interface Sheet {
  labels: PlacedLabel[];
}

/**
 * Distribui as cópias nas folhas, da esquerda para a direita e de cima para baixo.
 * A primeira folha começa na posição escolhida (1-based); as seguintes, na posição 1.
 */
export function paginate(
  items: SheetItem[],
  records: Map<string, LabelRecord>,
  capacity: number,
  startPosition: number,
): Sheet[] {
  const sequence: LabelRecord[] = [];
  for (const item of items) {
    const rec = records.get(item.recordId);
    if (!rec) continue;
    const n = Math.max(0, Math.floor(item.copies));
    for (let i = 0; i < n; i++) sequence.push(rec);
  }
  if (sequence.length === 0) return [];
  const start = Math.min(Math.max(1, Math.floor(startPosition)), capacity) - 1;
  const sheets: Sheet[] = [];
  let current: Sheet = { labels: [] };
  let pos = start;
  for (const rec of sequence) {
    if (pos >= capacity) {
      sheets.push(current);
      current = { labels: [] };
      pos = 0;
    }
    current.labels.push({ position: pos, record: rec });
    pos++;
  }
  sheets.push(current);
  return sheets;
}

export function totalCopies(items: SheetItem[], records: Map<string, LabelRecord>): number {
  return items.reduce((s, i) => (records.has(i.recordId) ? s + Math.max(0, Math.floor(i.copies)) : s), 0);
}
