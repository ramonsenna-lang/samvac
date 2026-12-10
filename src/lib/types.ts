/** Registro de etiqueta: somente dados da etiqueta, sem campos de pacientes. */
export interface LabelRecord {
  id: string;
  vaccine: string;
  /** Lote sempre como texto: preserva letras, hífens e zeros à esquerda. */
  lot: string;
  lab: string;
  unit: string;
  /** Chave da cor de destaque do nome da vacina, ou null para "Sem destaque". */
  color: string | null;
  createdAt: string;
  updatedAt: string;
}

export type LabelDraft = Pick<LabelRecord, 'vaccine' | 'lot' | 'lab' | 'unit' | 'color'>;

export interface PrintProfile {
  id: string;
  name: string;
  paperName: string;
  paperWidth: number; // mm
  paperHeight: number; // mm
  labelWidth: number; // mm
  labelHeight: number; // mm
  columns: number;
  rows: number;
  marginTop: number; // mm
  marginLeft: number; // mm
  gapX: number; // espaçamento entre colunas, mm
  gapY: number; // espaçamento entre linhas, mm
  offsetX: number; // deslocamento fino horizontal, mm
  offsetY: number; // deslocamento fino vertical, mm
  /**
   * Ajuste vertical do conteúdo por coluna física, mm (positivo desce).
   * Ausente em perfis antigos: equivale a 0,0 mm em todas as colunas.
   */
  columnOffsetsY?: number[];
  /** false enquanto os valores de margem e espaçamento forem estimados ("A calibrar"). */
  calibrated: boolean;
  updatedAt: string;
}

export interface Preferences {
  defaultUnit: string;
  activeProfileId: string;
}

export interface SheetItem {
  recordId: string;
  copies: number;
}

export const DEFAULT_UNIT = 'UBS 1 - Guará';

export const HIGHLIGHT_COLORS: { key: string; label: string; hex: string }[] = [
  { key: 'rosa', label: 'Rosa', hex: '#FF8A80' },
  { key: 'laranja', label: 'Laranja', hex: '#FFB74D' },
  { key: 'amarelo', label: 'Amarelo', hex: '#FFF176' },
  { key: 'verde', label: 'Verde', hex: '#A5D6A7' },
  { key: 'azul', label: 'Azul', hex: '#90CAF9' },
  { key: 'lilas', label: 'Lilás', hex: '#CE93D8' },
  { key: 'cinza', label: 'Cinza', hex: '#CFD8DC' },
];

export function colorHex(key: string | null): string | null {
  if (!key) return null;
  return HIGHLIGHT_COLORS.find((c) => c.key === key)?.hex ?? null;
}

export function colorLabel(key: string | null): string {
  if (!key) return 'Sem destaque';
  return HIGHLIGHT_COLORS.find((c) => c.key === key)?.label ?? 'Sem destaque';
}

/** Remove um "L:" digitado pelo usuário, para que a impressão mostre o prefixo uma única vez. */
export function normalizeLot(lot: string): string {
  return lot.trim().replace(/^L\s*:\s*/i, '').trim();
}

export function normalizeDraft(d: LabelDraft): LabelDraft {
  return {
    vaccine: d.vaccine.trim(),
    lot: normalizeLot(d.lot),
    lab: d.lab.trim(),
    unit: d.unit.trim(),
    color: d.color && colorHex(d.color) ? d.color : null,
  };
}

export function sameContent(a: LabelDraft, b: LabelDraft): boolean {
  return (
    a.vaccine === b.vaccine &&
    a.lot === b.lot &&
    a.lab === b.lab &&
    a.unit === b.unit &&
    (a.color ?? null) === (b.color ?? null)
  );
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
