import type { LabelRecord } from './types';
import { newId } from './types';

/**
 * Cadastros auxiliares: listas independentes de sugestões para o formulário.
 * Editar ou remover uma opção muda só as sugestões; as etiquetas salvas guardam o próprio texto.
 */
export type OptionKind = 'vaccine' | 'lab' | 'unit';

export interface OptionItem {
  id: string;
  kind: OptionKind;
  /** Grafia escolhida, usada na impressão. */
  value: string;
  /** Chave de comparação: sem acentos, sem diferença de maiúsculas e de espaços. */
  key: string;
  createdAt: string;
  updatedAt: string;
}

export const OPTION_KINDS: { kind: OptionKind; label: string; singular: string }[] = [
  { kind: 'vaccine', label: 'Vacinas', singular: 'vacina' },
  { kind: 'lab', label: 'Laboratórios', singular: 'laboratório' },
  { kind: 'unit', label: 'Unidades de saúde', singular: 'unidade de saúde' },
];

/** Espaços extras são removidos da grafia, sem mudar maiúsculas nem acentos. */
export function cleanValue(v: string): string {
  return v.replace(/\s+/g, ' ').trim();
}

export function optionKey(v: string): string {
  return cleanValue(v)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('pt-BR');
}

export function makeOption(kind: OptionKind, value: string): OptionItem {
  const now = new Date().toISOString();
  const v = cleanValue(value);
  return { id: newId(), kind, value: v, key: optionKey(v), createdAt: now, updatedAt: now };
}

export function findOption(list: OptionItem[], kind: OptionKind, value: string): OptionItem | undefined {
  const k = optionKey(value);
  return list.find((o) => o.kind === kind && o.key === k);
}

/** Extrai sugestões dos campos de etiquetas (instalações e backups antigos), sem duplicar. */
export function optionsFromLabels(
  labels: Pick<LabelRecord, 'vaccine' | 'lab' | 'unit'>[],
  existing: OptionItem[],
  extraUnits: string[] = [],
): OptionItem[] {
  const out: OptionItem[] = [];
  const all = [...existing];
  const add = (kind: OptionKind, value: string) => {
    if (!cleanValue(value)) return;
    if (findOption(all, kind, value)) return;
    const o = makeOption(kind, value);
    out.push(o);
    all.push(o);
  };
  for (const u of extraUnits) add('unit', u);
  for (const l of labels) {
    add('vaccine', l.vaccine);
    add('lab', l.lab);
    add('unit', l.unit);
  }
  return out;
}

export function sortOptions(list: OptionItem[]): OptionItem[] {
  return [...list].sort((a, b) => a.value.localeCompare(b.value, 'pt-BR', { sensitivity: 'base' }));
}
