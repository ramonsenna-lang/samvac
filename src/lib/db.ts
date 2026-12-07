import type { LabelRecord, Preferences, PrintProfile } from './types';
import { DEFAULT_UNIT } from './types';
import { DEFAULT_PROFILE_ID, defaultProfile } from './profiles';
import type { OptionItem } from './options';
import { optionsFromLabels } from './options';

/**
 * Banco local (IndexedDB) do SAMVAC.
 * Atualizações do esquema devem SEMPRE ser incrementais em `upgrade`, sem apagar stores
 * existentes, para que uma nova versão publicada no mesmo endereço preserve os cadastros.
 */
const DB_NAME = 'samvac';
const DB_VERSION = 2;

const LABELS = 'labels';
const PROFILES = 'printProfiles';
const SETTINGS = 'settings';
const OPTIONS = 'options';

let dbPromise: Promise<IDBDatabase> | null = null;

function upgrade(db: IDBDatabase, oldVersion: number) {
  if (oldVersion < 1) {
    const labels = db.createObjectStore(LABELS, { keyPath: 'id' });
    labels.createIndex('vaccine', 'vaccine', { unique: false });
    db.createObjectStore(PROFILES, { keyPath: 'id' });
    db.createObjectStore(SETTINGS, { keyPath: 'key' });
  }
  if (oldVersion < 2) {
    // v2: cadastros auxiliares (vacinas, laboratórios, unidades). Nada é apagado.
    const opts = db.createObjectStore(OPTIONS, { keyPath: 'id' });
    opts.createIndex('kind', 'kind', { unique: false });
  }
  // Próximas versões: `if (oldVersion < 3) { ... }` — somente acréscimos.
}

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Este navegador não oferece armazenamento local (IndexedDB).'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => upgrade(req.result, ev.oldVersion);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error('Falha ao abrir o banco local.'));
    req.onblocked = () =>
      reject(new Error('Feche outras abas do SAMVAC para concluir a atualização do banco local.'));
  });
  // Pede ao navegador para não limpar os dados automaticamente (quando suportado).
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
    navigator.storage.persist().catch(() => undefined);
  }
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transação cancelada.'));
  });
}

async function getAll<T>(store: string): Promise<T[]> {
  const db = await openDb();
  return reqToPromise(db.transaction(store, 'readonly').objectStore(store).getAll() as IDBRequest<T[]>);
}

async function put<T>(store: string, value: T): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value);
  await txDone(tx);
}

export async function listLabels(): Promise<LabelRecord[]> {
  return getAll<LabelRecord>(LABELS);
}

export async function saveLabel(rec: LabelRecord): Promise<void> {
  await put(LABELS, rec);
}

export async function deleteLabel(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(LABELS, 'readwrite');
  tx.objectStore(LABELS).delete(id);
  await txDone(tx);
}

export async function listProfiles(): Promise<PrintProfile[]> {
  const all = await getAll<PrintProfile>(PROFILES);
  if (!all.some((p) => p.id === DEFAULT_PROFILE_ID)) {
    const def = defaultProfile();
    await put(PROFILES, def);
    all.unshift(def);
  }
  return all;
}

export async function saveProfile(p: PrintProfile): Promise<void> {
  await put(PROFILES, p);
}

interface SettingRow {
  key: 'preferences';
  value: Preferences;
}

export function defaultPreferences(): Preferences {
  return { defaultUnit: DEFAULT_UNIT, activeProfileId: DEFAULT_PROFILE_ID };
}

export async function getPreferences(): Promise<Preferences> {
  const db = await openDb();
  const row = (await reqToPromise(
    db.transaction(SETTINGS, 'readonly').objectStore(SETTINGS).get('preferences'),
  )) as SettingRow | undefined;
  return { ...defaultPreferences(), ...(row?.value ?? {}) };
}

export async function savePreferences(p: Preferences): Promise<void> {
  await put<SettingRow>(SETTINGS, { key: 'preferences', value: p });
}

/** Grava tudo de uma vez (importação de backup): ou grava todos os itens, ou nenhum. */
export async function writeImport(
  labels: LabelRecord[],
  profiles: PrintProfile[],
  prefs: Preferences | null,
  options: OptionItem[] = [],
) {
  const db = await openDb();
  const tx = db.transaction([LABELS, PROFILES, SETTINGS, OPTIONS], 'readwrite');
  const os = tx.objectStore(OPTIONS);
  for (const o of options) os.put(o);
  const ls = tx.objectStore(LABELS);
  for (const l of labels) ls.put(l);
  const ps = tx.objectStore(PROFILES);
  for (const p of profiles) ps.put(p);
  if (prefs) tx.objectStore(SETTINGS).put({ key: 'preferences', value: prefs });
  await txDone(tx);
}

/**
 * Lista os cadastros auxiliares. Na primeira vez (instalação nova ou atualização da v1),
 * preenche as listas com os nomes já usados nas etiquetas salvas e com a unidade padrão.
 */
export async function listOptions(): Promise<OptionItem[]> {
  const db = await openDb();
  const seeded = await reqToPromise(db.transaction(SETTINGS, 'readonly').objectStore(SETTINGS).get('optionsSeeded'));
  const current = await getAll<OptionItem>(OPTIONS);
  if (seeded) return current;
  const [labels, prefRow] = await Promise.all([
    listLabels(),
    reqToPromise(db.transaction(SETTINGS, 'readonly').objectStore(SETTINGS).get('preferences')) as Promise<
      SettingRow | undefined
    >,
  ]);
  const units = [DEFAULT_UNIT];
  if (prefRow?.value?.defaultUnit) units.push(prefRow.value.defaultUnit);
  const fresh = optionsFromLabels(labels, current, units);
  const tx = db.transaction([OPTIONS, SETTINGS], 'readwrite');
  for (const o of fresh) tx.objectStore(OPTIONS).put(o);
  tx.objectStore(SETTINGS).put({ key: 'optionsSeeded', value: true });
  await txDone(tx);
  return [...current, ...fresh];
}

export async function saveOption(o: OptionItem): Promise<void> {
  await put(OPTIONS, o);
}

export async function deleteOption(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(OPTIONS, 'readwrite');
  tx.objectStore(OPTIONS).delete(id);
  await txDone(tx);
}