import type { LabelRecord, Preferences, PrintProfile } from './types';
import { colorHex, newId, normalizeDraft, sameContent } from './types';
import { getDeletedOptionKeys, writeImport } from './db';
import type { OptionItem, OptionKind } from './options';
import { cleanValue, findOption, makeOption, optionsFromLabels, tombstoneOf } from './options';

export const BACKUP_FORMAT = 'samvac-backup';
/**
 * v1: etiquetas, preferências e perfis. v2: + cadastros auxiliares (options).
 * v3: + catálogo de vacinas (catalogId, siglas, categorias, observações, ativa/desativada).
 */
export const BACKUP_VERSION = 3;

export interface BackupOption {
  kind: OptionKind;
  value: string;
  catalogId?: string;
  aliases?: string[];
  categories?: string[];
  categoryNotes?: Record<string, string>;
  active?: boolean;
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  labels: LabelRecord[];
  preferences: Preferences;
  printProfiles: PrintProfile[];
  options: BackupOption[];
}

export function buildBackup(
  labels: LabelRecord[],
  preferences: Preferences,
  profiles: PrintProfile[],
  options: OptionItem[],
): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    labels,
    preferences,
    printProfiles: profiles,
    options: options.map((o) => ({
      kind: o.kind,
      value: o.value,
      ...(o.catalogId ? { catalogId: o.catalogId } : {}),
      ...(o.aliases?.length ? { aliases: o.aliases } : {}),
      ...(o.categories?.length ? { categories: o.categories } : {}),
      ...(o.categoryNotes && Object.keys(o.categoryNotes).length ? { categoryNotes: o.categoryNotes } : {}),
      ...(o.active === false ? { active: false } : {}),
    })),
  };
}

export function downloadBackup(data: BackupFile) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  a.href = url;
  a.download = `samvac-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Valida o arquivo inteiro. Lança erro com mensagem em português se algo estiver inválido. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  if (!raw || typeof raw !== 'object') throw new Error('Conteúdo do backup inválido.');
  const o = raw as Record<string, unknown>;
  if (o.format !== BACKUP_FORMAT) throw new Error('Este arquivo não é um backup do SAMVAC.');
  if (!isNum(o.version) || o.version < 1) throw new Error('Versão do backup inválida.');
  if (o.version > BACKUP_VERSION)
    throw new Error('Este backup foi criado por uma versão mais nova do SAMVAC. Atualize a página e tente novamente.');
  if (!Array.isArray(o.labels)) throw new Error('O backup não contém a lista de etiquetas.');
  if (!Array.isArray(o.printProfiles)) throw new Error('O backup não contém os perfis de impressão.');

  const labels: LabelRecord[] = o.labels.map((l, i) => {
    const r = l as Record<string, unknown>;
    const n = i + 1;
    if (!r || typeof r !== 'object') throw new Error(`Etiqueta ${n}: registro inválido.`);
    if (!isStr(r.id) || !r.id) throw new Error(`Etiqueta ${n}: identificador ausente.`);
    if (!isStr(r.vaccine) || !r.vaccine.trim()) throw new Error(`Etiqueta ${n}: nome da vacina ausente.`);
    if (!isStr(r.lot) || !r.lot.trim()) throw new Error(`Etiqueta ${n}: lote ausente ou não está como texto.`);
    if (r.lab !== undefined && !isStr(r.lab)) throw new Error(`Etiqueta ${n}: laboratório inválido.`);
    if (r.unit !== undefined && !isStr(r.unit)) throw new Error(`Etiqueta ${n}: unidade inválida.`);
    if (r.color !== null && r.color !== undefined && (!isStr(r.color) || !colorHex(r.color)))
      throw new Error(`Etiqueta ${n}: cor de destaque desconhecida.`);
    const d = normalizeDraft({
      vaccine: r.vaccine,
      lot: r.lot,
      lab: (r.lab as string) ?? '',
      unit: (r.unit as string) ?? '',
      color: (r.color as string | null) ?? null,
    });
    const now = new Date().toISOString();
    return {
      id: r.id,
      ...d,
      createdAt: isStr(r.createdAt) ? r.createdAt : now,
      updatedAt: isStr(r.updatedAt) ? r.updatedAt : now,
    };
  });

  const numFields = [
    'paperWidth', 'paperHeight', 'labelWidth', 'labelHeight', 'columns', 'rows',
    'marginTop', 'marginLeft', 'gapX', 'gapY', 'offsetX', 'offsetY',
  ] as const;
  const printProfiles: PrintProfile[] = o.printProfiles.map((p, i) => {
    const r = p as Record<string, unknown>;
    const n = i + 1;
    if (!r || typeof r !== 'object') throw new Error(`Perfil ${n}: registro inválido.`);
    if (!isStr(r.id) || !isStr(r.name)) throw new Error(`Perfil ${n}: identificação ausente.`);
    for (const f of numFields) if (!isNum(r[f])) throw new Error(`Perfil ${n}: campo ${f} inválido.`);
    if ((r.columns as number) < 1 || (r.rows as number) < 1) throw new Error(`Perfil ${n}: grade inválida.`);
    // Opcional: backups anteriores ao ajuste por coluna não têm este campo (equivale a 0,0 mm).
    if (r.columnOffsetsY !== undefined && !(Array.isArray(r.columnOffsetsY) && r.columnOffsetsY.every(isNum)))
      throw new Error(`Perfil ${n}: ajuste vertical por coluna inválido.`);
    return {
      id: r.id,
      name: r.name,
      paperName: isStr(r.paperName) ? r.paperName : 'Carta',
      calibrated: r.calibrated === true,
      updatedAt: isStr(r.updatedAt) ? r.updatedAt : new Date().toISOString(),
      ...Object.fromEntries(numFields.map((f) => [f, r[f] as number])),
      ...(r.columnOffsetsY ? { columnOffsetsY: r.columnOffsetsY as number[] } : {}),
    } as PrintProfile;
  });

  let preferences: Preferences = { defaultUnit: '', activeProfileId: '' };
  if (o.preferences && typeof o.preferences === 'object') {
    const pr = o.preferences as Record<string, unknown>;
    preferences = {
      defaultUnit: isStr(pr.defaultUnit) ? pr.defaultUnit : '',
      activeProfileId: isStr(pr.activeProfileId) ? pr.activeProfileId : '',
    };
  }

  const options: BackupOption[] = [];
  if (o.options !== undefined) {
    if (!Array.isArray(o.options)) throw new Error('A lista de cadastros auxiliares do backup é inválida.');
    o.options.forEach((x, i) => {
      const r = x as Record<string, unknown>;
      if (!r || typeof r !== 'object' || !['vaccine', 'lab', 'unit'].includes(r.kind as string) || !isStr(r.value))
        throw new Error(`Cadastro auxiliar ${i + 1}: registro inválido.`);
      const strList = (v: unknown) => Array.isArray(v) && v.every(isStr);
      if (r.aliases !== undefined && !strList(r.aliases)) throw new Error(`Cadastro auxiliar ${i + 1}: siglas inválidas.`);
      if (r.categories !== undefined && !strList(r.categories))
        throw new Error(`Cadastro auxiliar ${i + 1}: categorias inválidas.`);
      if (r.catalogId !== undefined && !isStr(r.catalogId)) throw new Error(`Cadastro auxiliar ${i + 1}: identificador inválido.`);
      if (r.categoryNotes !== undefined && (typeof r.categoryNotes !== 'object' || r.categoryNotes === null || !Object.values(r.categoryNotes).every(isStr)))
        throw new Error(`Cadastro auxiliar ${i + 1}: observações inválidas.`);
      if (cleanValue(r.value))
        options.push({
          kind: r.kind as OptionKind,
          value: cleanValue(r.value),
          catalogId: r.catalogId as string | undefined,
          aliases: r.aliases as string[] | undefined,
          categories: r.categories as string[] | undefined,
          categoryNotes: r.categoryNotes as Record<string, string> | undefined,
          active: r.active === false ? false : undefined,
        });
    });
  }

  return {
    format: BACKUP_FORMAT,
    version: o.version,
    exportedAt: isStr(o.exportedAt) ? o.exportedAt : '',
    labels,
    preferences,
    printProfiles,
    options,
  };
}

export interface ImportResult {
  added: number;
  duplicates: number;
  conflicts: number;
  profilesAdded: number;
  profilesKept: number;
  optionsAdded: number;
}

/**
 * Mescla o backup com o repositório atual:
 * - registros novos são acrescentados;
 * - duplicatas idênticas (mesmo conteúdo) são ignoradas;
 * - em conflito (mesmo identificador, conteúdo diferente) o registro existente é preservado
 *   e o importado entra como um novo registro, sem perda de dados.
 * Perfis e preferências existentes também são preservados.
 */
export async function importBackup(
  backup: BackupFile,
  current: { labels: LabelRecord[]; profiles: PrintProfile[]; preferences: Preferences | null; options: OptionItem[] },
): Promise<ImportResult> {
  const byId = new Map(current.labels.map((l) => [l.id, l]));
  const known: LabelRecord[] = [...current.labels];
  const toWrite: LabelRecord[] = [];
  const result: ImportResult = {
    added: 0,
    duplicates: 0,
    conflicts: 0,
    profilesAdded: 0,
    profilesKept: 0,
    optionsAdded: 0,
  };

  for (const imp of backup.labels) {
    if (known.some((k) => sameContent(k, imp))) {
      result.duplicates++;
      continue;
    }
    let rec = imp;
    if (byId.has(imp.id)) {
      result.conflicts++;
      rec = { ...imp, id: newId() };
    } else {
      result.added++;
    }
    byId.set(rec.id, rec);
    known.push(rec);
    toWrite.push(rec);
  }

  const profileIds = new Set(current.profiles.map((p) => p.id));
  const profilesToWrite: PrintProfile[] = [];
  for (const p of backup.printProfiles) {
    if (profileIds.has(p.id)) {
      result.profilesKept++;
    } else {
      profilesToWrite.push(p);
      profileIds.add(p.id);
      result.profilesAdded++;
    }
  }

  // Cadastros auxiliares: acrescenta só opções novas (sem diferença de maiúsculas, acentos ou espaços).
  // Backups antigos (v1) não têm listas: as sugestões são recuperadas dos campos das etiquetas.
  let optionsToWrite: OptionItem[];
  if (backup.version < 2) {
    optionsToWrite = optionsFromLabels(backup.labels, current.options);
  } else {
    const all = [...current.options];
    optionsToWrite = [];
    for (const bo of backup.options) {
      // Nunca sobrescreve: vacina do catálogo já presente (mesmo identificador) ou mesmo nome é mantida como está.
      if (bo.catalogId && all.some((x) => x.catalogId === bo.catalogId)) continue;
      if (findOption(all, bo.kind, bo.value)) continue;
      const o: OptionItem = { ...makeOption(bo.kind, bo.value) };
      if (bo.catalogId) o.catalogId = bo.catalogId;
      if (bo.aliases?.length) o.aliases = bo.aliases;
      if (bo.categories?.length) o.categories = bo.categories;
      if (bo.categoryNotes) o.categoryNotes = bo.categoryNotes;
      if (bo.active === false) o.active = false;
      all.push(o);
      optionsToWrite.push(o);
    }
  }
  // Opções excluídas pela usuária não voltam por importação.
  const deleted = await getDeletedOptionKeys();
  optionsToWrite = optionsToWrite.filter((o) => !deleted.has(tombstoneOf(o.kind, o.value)));
  result.optionsAdded = optionsToWrite.length;

  await writeImport(toWrite, profilesToWrite, null, optionsToWrite);
  return result;
}
