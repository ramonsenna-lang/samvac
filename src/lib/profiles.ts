import type { PrintProfile } from './types';

export const DEFAULT_PROFILE_ID = 'aquattro-044880';

/**
 * Perfil padrão "Aquattro 044880 — Carta — 80 etiquetas".
 * Papel, tamanho da etiqueta e grade vêm da embalagem.
 * Margens e espaçamentos são estimados pela geometria equivalente de 80 etiquetas
 * de 44,45 × 12,70 mm em papel Carta (A calibrar na impressora do posto).
 */
export function defaultProfile(): PrintProfile {
  return {
    id: DEFAULT_PROFILE_ID,
    name: 'Aquattro 044880 — Carta — 80 etiquetas',
    paperName: 'Carta',
    paperWidth: 215.9,
    paperHeight: 279.4,
    labelWidth: 44.45,
    labelHeight: 12.7,
    columns: 4,
    rows: 20,
    marginTop: 12.7,
    marginLeft: 7.14,
    gapX: 7.94,
    gapY: 0,
    offsetX: 0,
    offsetY: 0,
    calibrated: false,
    updatedAt: new Date(0).toISOString(),
  };
}

export function capacity(p: PrintProfile): number {
  return p.columns * p.rows;
}

export interface GridCheck {
  ok: boolean;
  messages: string[];
  right: number;
  bottom: number;
}

const EPS = 0.05;

/** Incremento do ajuste vertical por coluna, mm. */
export const COLUMN_STEP = 0.1;

export function roundStep(v: number): number {
  return Math.round(v * 10) / 10 || 0;
}

/** Ajuste vertical (mm) de uma coluna 0-based; 0 quando o perfil ainda não tem ajustes. */
export function columnOffsetY(p: Pick<PrintProfile, 'columnOffsetsY'>, col: number): number {
  return p.columnOffsetsY?.[col] ?? 0;
}

/** Lista completa de ajustes, com um valor por coluna do perfil. */
export function columnOffsets(p: PrintProfile): number[] {
  return Array.from({ length: p.columns }, (_, c) => columnOffsetY(p, c));
}

/** Limite do ajuste: meia etiqueta. Acima disso o texto já estaria na etiqueta vizinha. */
export function maxColumnOffset(p: PrintProfile): number {
  return Math.floor(p.labelHeight * 5) / 10;
}

/** Linhas (0-based) que recebem a cruz no teste: primeira, intermediária e última. */
export function testRows(p: PrintProfile): number[] {
  return [...new Set([0, Math.floor((p.rows - 1) / 2), p.rows - 1])];
}

/** Distância (mm) entre as cruzes da primeira e da última linha em escala 100%. */
export function crossSpan(p: PrintProfile): number {
  return (p.rows - 1) * (p.labelHeight + p.gapY);
}

/** Valida se a grade inteira, com margens e deslocamento, cabe dentro da folha. */
export function checkGrid(p: PrintProfile): GridCheck {
  const messages: string[] = [];
  const nums: [string, number][] = [
    ['Margem superior', p.marginTop],
    ['Margem esquerda', p.marginLeft],
    ['Espaçamento entre colunas', p.gapX],
    ['Espaçamento entre linhas', p.gapY],
    ['Deslocamento horizontal', p.offsetX],
    ['Deslocamento vertical', p.offsetY],
  ];
  for (const [name, v] of nums) {
    if (!Number.isFinite(v)) messages.push(`${name}: informe um número.`);
  }
  const limit = maxColumnOffset(p);
  columnOffsets(p).forEach((v, c) => {
    if (!Number.isFinite(v)) messages.push(`Ajuste vertical da coluna ${c + 1}: informe um número.`);
    else if (Math.abs(v) > limit + 1e-6)
      messages.push(`Ajuste vertical da coluna ${c + 1}: use um valor entre -${fmt(limit)} e +${fmt(limit)} mm.`);
  });
  if (p.gapX < 0) messages.push('O espaçamento entre colunas não pode ser negativo.');
  if (p.gapY < 0) messages.push('O espaçamento entre linhas não pode ser negativo.');
  const left = p.marginLeft + p.offsetX;
  const top = p.marginTop + p.offsetY;
  const right = left + p.columns * p.labelWidth + (p.columns - 1) * p.gapX;
  const bottom = top + p.rows * p.labelHeight + (p.rows - 1) * p.gapY;
  if (left < -EPS) messages.push('A primeira coluna começa antes da borda esquerda da folha.');
  if (top < -EPS) messages.push('A primeira linha começa antes da borda superior da folha.');
  if (right > p.paperWidth + EPS)
    messages.push(
      `A última coluna termina em ${fmt(right)} mm, além da largura da folha (${fmt(p.paperWidth)} mm).`,
    );
  if (bottom > p.paperHeight + EPS)
    messages.push(
      `A última linha termina em ${fmt(bottom)} mm, além da altura da folha (${fmt(p.paperHeight)} mm).`,
    );
  return { ok: messages.length === 0, messages, right, bottom };
}

export function fmt(n: number): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Posição (mm) do canto superior esquerdo de uma etiqueta, índice 0-based. */
export function cellOrigin(p: PrintProfile, index: number): { x: number; y: number } {
  const col = index % p.columns;
  const row = Math.floor(index / p.columns);
  return {
    x: p.marginLeft + p.offsetX + col * (p.labelWidth + p.gapX),
    y: p.marginTop + p.offsetY + row * (p.labelHeight + p.gapY),
  };
}
