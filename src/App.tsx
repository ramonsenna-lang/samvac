import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { LabelRecord, Preferences, PrintProfile, SheetItem } from './lib/types';
import * as db from './lib/db';
import { defaultProfile, DEFAULT_PROFILE_ID } from './lib/profiles';
import { paginate } from './lib/layout';
import type { OptionItem, OptionKind } from './lib/options';
import { cleanValue, findOption, makeOption, optionKey, tombstoneOf } from './lib/options';
import { useRoute } from './lib/router';
import type { Route } from './lib/router';
import { Welcome } from './components/Welcome';
import { Repository } from './components/Repository';
import { Builder } from './components/Builder';
import { Settings } from './components/Settings';
import { PrintRoot } from './components/PrintRoot';
import type { PrintJob } from './components/PrintRoot';

const SHEET_KEY = 'samvac.sheet';

export type OptionPatch = Partial<Pick<OptionItem, 'value' | 'aliases' | 'categories' | 'active'>>;

export interface Store {
  records: LabelRecord[];
  options: OptionItem[];
  /** Salva uma opção nova; se já existir (ignorando maiúsculas, acentos e espaços), devolve a existente. */
  addOption: (
    kind: OptionKind,
    value: string,
    extra?: Pick<OptionItem, 'categories'>,
  ) => Promise<{ option: OptionItem; created: boolean }>;
  /** Altera nome, siglas, categorias ou estado (ativa/desativada). Devolve mensagem de erro, ou null. */
  updateOption: (id: string, patch: OptionPatch) => Promise<string | null>;
  removeOption: (id: string) => Promise<void>;
  recordMap: Map<string, LabelRecord>;
  prefs: Preferences;
  profiles: PrintProfile[];
  profile: PrintProfile;
  sheetItems: SheetItem[];
  startPosition: number;
  reload: () => Promise<void>;
  saveRecord: (r: LabelRecord) => Promise<void>;
  removeRecord: (id: string) => Promise<void>;
  setPrefs: (p: Preferences) => Promise<void>;
  saveProfile: (p: PrintProfile) => Promise<void>;
  setSheetItems: (items: SheetItem[]) => void;
  addToSheet: (id: string, copies?: number) => void;
  setStartPosition: (n: number) => void;
  print: (job: PrintJob) => void;
  notify: (msg: string) => void;
  go: (r: Route) => void;
}

function loadSheet(): { items: SheetItem[]; start: number } {
  try {
    const raw = sessionStorage.getItem(SHEET_KEY);
    if (raw) {
      const v = JSON.parse(raw);
      if (Array.isArray(v.items)) return { items: v.items, start: Number(v.start) || 1 };
    }
  } catch {
    /* ignora */
  }
  return { items: [], start: 1 };
}

export function App() {
  const [route, go] = useRoute();
  const [records, setRecords] = useState<LabelRecord[]>([]);
  const [options, setOptions] = useState<OptionItem[]>([]);
  const [prefs, setPrefsState] = useState<Preferences>(db.defaultPreferences());
  const [profiles, setProfiles] = useState<PrintProfile[]>([defaultProfile()]);
  const [loaded, setLoaded] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [sheetItems, setSheetItems] = useState<SheetItem[]>(() => loadSheet().items);
  const [startPosition, setStartPosition] = useState<number>(() => loadSheet().start);
  const [printJob, setPrintJob] = useState<PrintJob | null>(null);
  const [toast, setToast] = useState('');

  const reload = useCallback(async () => {
    try {
      const [r, p, pr, op] = await Promise.all([
        db.listLabels(),
        db.getPreferences(),
        db.listProfiles(),
        db.listOptions(),
      ]);
      setRecords(r);
      setOptions(op);
      setPrefsState(p);
      setProfiles(pr);
      setDbError(null);
    } catch (e) {
      setDbError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    sessionStorage.setItem(SHEET_KEY, JSON.stringify({ items: sheetItems, start: startPosition }));
  }, [sheetItems, startPosition]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const recordMap = useMemo(() => new Map(records.map((r) => [r.id, r])), [records]);
  const profile =
    profiles.find((p) => p.id === prefs.activeProfileId) ??
    profiles.find((p) => p.id === DEFAULT_PROFILE_ID) ??
    defaultProfile();

  // Executa a impressão depois que o conteúdo de impressão foi renderizado.
  useEffect(() => {
    if (!printJob) return;
    const done = () => setPrintJob(null);
    window.addEventListener('afterprint', done, { once: true });
    const t = setTimeout(() => window.print(), 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
    };
  }, [printJob]);

  const store: Store = {
    records,
    options,
    addOption: async (kind, value, extra) => {
      const existing = findOption(options, kind, value);
      if (existing) {
        if (existing.active === false) {
          const re = { ...existing, active: true, updatedAt: new Date().toISOString() };
          await db.saveOption(re);
          setOptions((prev) => prev.map((o) => (o.id === re.id ? re : o)));
          return { option: re, created: true };
        }
        return { option: existing, created: false };
      }
      const o = { ...makeOption(kind, value), ...(extra ?? {}) };
      await db.saveOption(o);
      await db.setOptionDeleted(tombstoneOf(kind, o.value), false);
      setOptions((prev) => [...prev, o]);
      return { option: o, created: true };
    },
    updateOption: async (id, patch) => {
      const cur = options.find((o) => o.id === id);
      if (!cur) return 'Opção não encontrada.';
      const next: OptionItem = { ...cur, ...patch, updatedAt: new Date().toISOString() };
      if (patch.value !== undefined) {
        const v = cleanValue(patch.value);
        if (!v) return 'Digite um nome.';
        const k = optionKey(v);
        const dup = options.find((o) => o.id !== id && o.kind === cur.kind && o.key === k);
        if (dup)
          return `Já existe “${dup.value}” nesta lista${dup.active === false ? ' (desativada)' : ''}. Use a opção existente; nenhuma duplicata foi criada.`;
        next.value = v;
        next.key = k;
      }
      await db.saveOption(next);
      setOptions((prev) => prev.map((o) => (o.id === id ? next : o)));
      return null;
    },    removeOption: async (id) => {
      const cur = options.find((o) => o.id === id);
      await db.deleteOption(id);
      if (cur) await db.setOptionDeleted(tombstoneOf(cur.kind, cur.value), true);
      setOptions((prev) => prev.filter((o) => o.id !== id));
      // Unidade excluída que era a padrão: limpa a preferência para a usuária escolher outra.
      if (cur?.kind === 'unit' && optionKey(prefs.defaultUnit) === cur.key) {
        const next = { ...prefs, defaultUnit: '' };
        await db.savePreferences(next);
        setPrefsState(next);
        setToast(`“${cur.value}” era a unidade padrão. Escolha outra em Unidade padrão.`);
      }
    },
    recordMap,
    prefs,
    profiles,
    profile,
    sheetItems,
    startPosition,
    reload,
    saveRecord: async (r) => {
      await db.saveLabel(r);
      setRecords((prev) => {
        const i = prev.findIndex((x) => x.id === r.id);
        if (i < 0) return [...prev, r];
        const next = [...prev];
        next[i] = r;
        return next;
      });
    },
    removeRecord: async (id) => {
      await db.deleteLabel(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      setSheetItems((prev) => prev.filter((i) => i.recordId !== id));
    },
    setPrefs: async (p) => {
      await db.savePreferences(p);
      setPrefsState(p);
    },
    saveProfile: async (p) => {
      await db.saveProfile(p);
      setProfiles((prev) => {
        const i = prev.findIndex((x) => x.id === p.id);
        if (i < 0) return [...prev, p];
        const next = [...prev];
        next[i] = p;
        return next;
      });
    },
    setSheetItems,
    addToSheet: (id, copies = 1) => {
      setSheetItems((prev) => {
        const i = prev.findIndex((x) => x.recordId === id);
        if (i >= 0) {
          const next = [...prev];
          next[i] = { ...next[i], copies: next[i].copies + copies };
          return next;
        }
        return [...prev, { recordId: id, copies }];
      });
    },
    setStartPosition,
    print: (job) => setPrintJob(job),
    notify: setToast,
    go,
  };

  const sheets = useMemo(
    () => paginate(sheetItems, recordMap, profile.columns * profile.rows, startPosition),
    [sheetItems, recordMap, profile, startPosition],
  );

  return (
    <>
      <div className="app" data-printing={printJob ? printJob.kind : undefined}>
        {route === 'welcome' ? (
          <Welcome onEnter={() => go('repository')} />
        ) : (
          <Shell route={route} go={go} sheetCount={sheetItems.length}>
            {dbError && (
              <div className="alert alert-error" role="alert">
                <strong>Não foi possível abrir o armazenamento local.</strong> {dbError} Verifique se o navegador
                não está em modo privativo ou com o armazenamento de sites bloqueado.
              </div>
            )}
            {!loaded ? (
              <p className="muted">Carregando o repositório…</p>
            ) : route === 'repository' ? (
              <Repository store={store} />
            ) : route === 'builder' ? (
              <Builder store={store} sheets={sheets} />
            ) : (
              <Settings store={store} />
            )}
          </Shell>
        )}
        <div className="toast" role="status" aria-live="polite">
          {toast && <div className="toast-msg">{toast}</div>}
        </div>
      </div>
      <PrintRoot job={printJob} profile={profile} sheets={sheets} />
    </>
  );
}

function Shell({
  route,
  go,
  sheetCount,
  children,
}: {
  route: Route;
  go: (r: Route) => void;
  sheetCount: number;
  children: ReactNode;
}) {
  const link = (r: Route, label: string, extra?: ReactNode) => (
    <a
      href={r === 'repository' ? '/repositorio' : r === 'builder' ? '/montar' : '/configuracoes'}
      className={`nav-link${route === r ? ' active' : ''}`}
      aria-current={route === r ? 'page' : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        go(r);
      }}
    >
      {label}
      {extra}
    </a>
  );
  return (
    <div className="shell">
      <header className="topbar">
        <a
          href="/"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            go('welcome');
          }}
        >
          <img src="/brand/samvac-logo.png" alt="SAMVAC — página inicial" className="brand-logo" />
          <span className="brand-sub">Etiquetas de Vacinação</span>
        </a>
        <nav className="nav" aria-label="Navegação principal">
          {link('repository', 'Repositório')}
          {link(
            'builder',
            'Montar folha',
            sheetCount > 0 ? (
              <span className="badge" aria-label={`${sheetCount} modelos na folha`}>
                {sheetCount}
              </span>
            ) : null,
          )}
          {link('settings', 'Configurações de impressão')}
        </nav>
      </header>
      <main className="main" id="conteudo">
        {children}
      </main>
      <footer className="footer">
        SamVac — Desenvolvido por Ramon Senna em homenagem à sua irmã, a enfermeira Samara Linze.
        <br />
        Os cadastros são armazenados apenas neste navegador.
      </footer>
    </div>
  );
}
