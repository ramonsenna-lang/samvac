import { useEffect, useRef, useState } from 'react';
import type { Store } from '../App';
import type { PrintProfile } from '../lib/types';
import {
  checkGrid,
  columnOffsets,
  crossSpan,
  defaultProfile,
  DEFAULT_PROFILE_ID,
  fmt,
  testRows,
} from '../lib/profiles';
import { buildBackup, downloadBackup, importBackup, parseBackup } from '../lib/backup';
import { PrintHelp } from './PrintHelp';
import { ColumnOffsets } from './ColumnOffsets';
import { AuxLists } from './AuxLists';
import { Combobox } from './Combobox';
import { cleanValue, isActive, sortOptions } from '../lib/options';
import { currentTheme, setTheme } from '../lib/theme';
import type { Theme } from '../lib/theme';

/** Aparência: modo claro (padrão) ou escuro, aplicado na hora e salvo neste navegador. */
function Appearance() {
  const [theme, setThemeState] = useState<Theme>(currentTheme());
  const choose = (t: Theme) => {
    setTheme(t);
    setThemeState(t);
  };
  return (
    <section className="panel" aria-labelledby="aparencia-title">
      <h2 id="aparencia-title">Aparência</h2>
      <div className="theme-options" role="radiogroup" aria-labelledby="aparencia-title">
        {(
          [
            ['light', 'Modo claro'],
            ['dark', 'Modo escuro'],
          ] as [Theme, string][]
        ).map(([t, label]) => (
          <label key={t} className={`theme-opt theme-opt-${t}${theme === t ? ' selected' : ''}`}>
            <input type="radio" name="theme" value={t} checked={theme === t} onChange={() => choose(t)} />
            <span className="theme-swatch" aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
      <p className="hint">
        A escolha vale para este navegador. A folha, as etiquetas e a impressão continuam brancas nos dois modos.
      </p>
    </section>
  );
}

type NumKey = 'marginTop' | 'marginLeft' | 'gapX' | 'gapY' | 'offsetX' | 'offsetY';

const FIELDS: { key: NumKey; label: string; hint: string; estimated: boolean }[] = [
  { key: 'marginTop', label: 'Margem superior', hint: 'Da borda de cima do papel até a primeira linha.', estimated: true },
  { key: 'marginLeft', label: 'Margem esquerda', hint: 'Da borda esquerda do papel até a primeira coluna.', estimated: true },
  { key: 'gapY', label: 'Espaçamento entre linhas', hint: 'Espaço vertical entre uma etiqueta e a de baixo.', estimated: true },
  { key: 'gapX', label: 'Espaçamento entre colunas', hint: 'Espaço horizontal entre uma etiqueta e a do lado.', estimated: true },
  { key: 'offsetX', label: 'Deslocamento fino horizontal', hint: 'Positivo move tudo para a direita.', estimated: false },
  { key: 'offsetY', label: 'Deslocamento fino vertical', hint: 'Positivo move tudo para baixo.', estimated: false },
];

export function Settings({ store }: { store: Store }) {
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Configurações de impressão</h1>
          <p className="muted">Calibração da folha adesiva, unidade padrão, cadastros auxiliares e backup dos dados locais.</p>
        </div>
      </div>
      <div className="settings-grid">
        <ProfileEditor store={store} />
        <div className="settings-side">
          <Appearance />
          <DefaultUnit store={store} />
          <BackupPanel store={store} />
        </div>
      </div>
      <AuxLists store={store} />
    </div>
  );
}

function ProfileEditor({ store }: { store: Store }) {
  const saved = store.profile;
  const [draft, setDraft] = useState<PrintProfile>(saved);
  const [texts, setTexts] = useState<Record<NumKey, string>>(() => toTexts(saved));
  useEffect(() => {
    setDraft(saved);
    setTexts(toTexts(saved));
  }, [saved]);

  const grid = checkGrid(draft);
  const savedCols = columnOffsets(saved);
  const draftCols = columnOffsets(draft);
  const dirty =
    FIELDS.some((f) => draft[f.key] !== saved[f.key]) ||
    draft.calibrated !== saved.calibrated ||
    draftCols.some((v, c) => v !== savedCols[c]);
  const rowsWithCross = testRows(saved).map((r) => r + 1);

  const change = (k: NumKey, v: string) => {
    setTexts({ ...texts, [k]: v });
    const n = Number(v.replace(',', '.'));
    setDraft({ ...draft, [k]: v.trim() === '' ? NaN : n });
  };

  const save = async () => {
    if (!grid.ok) return;
    await store.saveProfile({ ...draft, updatedAt: new Date().toISOString() });
    store.notify('Ajustes de impressão salvos.');
  };

  const reset = async () => {
    if (!window.confirm(
      'Restaurar as margens e espaçamentos estimados de fábrica? Os ajustes atuais, inclusive os por coluna, serão substituídos.',
    ))
      return;
    const def = defaultProfile();
    const next: PrintProfile =
      saved.id === DEFAULT_PROFILE_ID
        ? { ...def, updatedAt: new Date().toISOString() }
        : { ...saved, offsetX: 0, offsetY: 0, columnOffsetsY: undefined, calibrated: false, updatedAt: new Date().toISOString() };
    await store.saveProfile(next);
    store.notify('Valores de fábrica restaurados.');
  };

  return (
    <section className="panel" aria-labelledby="perfil-title">
      <h2 id="perfil-title">{saved.name}</h2>
      <dl className="specs">
        <div>
          <dt>Papel</dt>
          <dd>
            {saved.paperName}, retrato, {fmt(saved.paperWidth)} × {fmt(saved.paperHeight)} mm
          </dd>
        </div>
        <div>
          <dt>Etiqueta</dt>
          <dd>
            {fmt(saved.labelWidth)} × {fmt(saved.labelHeight)} mm
          </dd>
        </div>
        <div>
          <dt>Grade</dt>
          <dd>
            {saved.columns} colunas × {saved.rows} linhas = {saved.columns * saved.rows} posições
          </dd>
        </div>
      </dl>

      {!draft.calibrated && (
        <p className="alert alert-warn">
          Os valores marcados como <span className="tag-cal">A calibrar</span> são estimativas para esta folha. Imprima o
          teste de alinhamento e ajuste antes de usar as folhas adesivas.
        </p>
      )}

      <h3>Calibração</h3>
      <div className="mm-grid">
        {FIELDS.map((f) => {
          const id = `p-${f.key}`;
          return (
            <div className="field" key={f.key}>
              <label htmlFor={id}>
                {f.label} (mm){' '}
                {f.estimated && !draft.calibrated && <span className="tag-cal">A calibrar</span>}
              </label>
              <input
                id={id}
                type="text"
                inputMode="decimal"
                value={texts[f.key]}
                onChange={(e) => change(f.key, e.target.value)}
                aria-describedby={`${id}-h`}
                aria-invalid={!Number.isFinite(draft[f.key])}
              />
              <p className="hint" id={`${id}-h`}>
                {f.hint}
              </p>
            </div>
          );
        })}
      </div>

      <ColumnOffsets
        values={draftCols}
        onChange={(next) => setDraft({ ...draft, columnOffsetsY: next })}
        resetKey={saved.updatedAt}
      />

      <label className="check">
        <input
          type="checkbox"
          checked={draft.calibrated}
          onChange={(e) => setDraft({ ...draft, calibrated: e.target.checked })}
        />
        Calibração conferida na impressora do posto
      </label>

      {grid.ok ? (
        <p className="alert alert-ok">
          A grade cabe na folha: termina em {fmt(grid.right)} mm na horizontal e {fmt(grid.bottom)} mm na vertical.
        </p>
      ) : (
        <div className="alert alert-error" role="alert">
          <strong>A grade não cabe na folha.</strong>
          <ul>
            {grid.messages.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={save} disabled={!dirty || !grid.ok}>
          Salvar ajustes
        </button>
        <button
          type="button"
          className="btn btn-accent"
          disabled={dirty || !grid.ok}
          title={dirty ? 'Salve os ajustes antes de imprimir o teste' : undefined}
          onClick={() => store.print({ kind: 'test' })}
        >
          Imprimir teste de alinhamento
        </button>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Restaurar valores de fábrica
        </button>
      </div>
      {dirty && <p className="hint">Há ajustes não salvos. O teste e a impressão usam os valores salvos.</p>}

      <div className="calib-guide">
        <h3>Como calibrar</h3>
        <ol>
          <li>
            Clique em “Imprimir teste de alinhamento” e imprima em papel comum do mesmo tamanho do perfil (
            {saved.paperName}, {fmt(saved.paperWidth)} × {fmt(saved.paperHeight)} mm), em escala 100% ou “Tamanho real”.
          </li>
          {saved.rows > 1 && (
            <li>
              <strong>Confira a escala primeiro.</strong> Com uma régua, meça da cruz da linha 1 até a cruz da linha{' '}
              {saved.rows}, na mesma coluna. O certo é {fmt(crossSpan(saved))} mm. Se der menos, a impressora está
              reduzindo a página: confira o papel {saved.paperName} e a escala 100% no navegador e também nas propriedades
              da impressora.
            </li>
          )}
          <li>
            Coloque o papel impresso sobre uma folha adesiva e olhe contra a luz. Os contornos devem coincidir com as
            etiquetas, e as cruzes (linhas {rowsWithCross.join(', ')}) devem ficar no centro delas.
          </li>
          <li>
            <strong>Se tudo estiver deslocado igualmente</strong> (o mesmo desvio em cima e embaixo), ajuste a margem
            superior ou esquerda, ou o deslocamento fino, pela medida do desvio.
          </li>
          <li>
            <strong>Se o desvio aumentar ao longo da folha</strong> (certo no início e errado no fim), confira a escala.
            Só se ela estiver correta, ajuste o espaçamento entre linhas ou colunas. Divida o desvio da última linha por {saved.rows - 1} (ou da última coluna
            por {saved.columns - 1}).
          </li>
          <li>
            <strong>Se só uma coluna estiver desviada, por igual da primeira à última linha</strong>, use o “Ajuste
            vertical por coluna”. Ele move o texto e a cruz; o contorno continua no lugar original.
          </li>
          <li>Salve, imprima o teste de novo e repita até alinhar. Depois marque “Calibração conferida”.</li>
        </ol>
      </div>
      <PrintHelp profile={saved} />
    </section>
  );
}

function toTexts(p: PrintProfile): Record<NumKey, string> {
  return Object.fromEntries(FIELDS.map((f) => [f.key, String(p[f.key]).replace('.', ',')])) as Record<NumKey, string>;
}

function DefaultUnit({ store }: { store: Store }) {
  const [unit, setUnit] = useState(store.prefs.defaultUnit);
  useEffect(() => setUnit(store.prefs.defaultUnit), [store.prefs.defaultUnit]);
  const unitOptions = sortOptions(store.options.filter((o) => o.kind === 'unit' && isActive(o))).map((o) => ({
    value: o.value,
  }));
  const save = async () => {
    await store.setPrefs({ ...store.prefs, defaultUnit: cleanValue(unit) });
    store.notify(cleanValue(unit) ? 'Unidade padrão atualizada para novos registros.' : 'Unidade padrão removida.');
  };
  return (
    <section className="panel" aria-labelledby="unidade-title">
      <h2 id="unidade-title">Unidade padrão</h2>
      {!store.prefs.defaultUnit && (
        <p className="alert alert-warn">Nenhuma unidade padrão definida. Escolha uma para preencher novos registros.</p>
      )}
      <Combobox
        id="default-unit"
        label="Unidade de saúde sugerida em novos registros"
        noun="unidade de saúde"
        value={unit}
        onChange={setUnit}
        options={unitOptions}
        onSaveOption={async (v) => {
          await store.addOption('unit', v);
        }}
        describedBy="default-unit-h"
      />
      <p className="hint" id="default-unit-h">
        Registros já salvos não mudam. Cada registro pode ter sua própria unidade. Deixe em branco para não sugerir
        unidade.
      </p>
      <button
        type="button"
        className="btn btn-primary"
        onClick={save}
        disabled={cleanValue(unit) === store.prefs.defaultUnit}
      >
        Salvar unidade padrão
      </button>
    </section>
  );
}

function BackupPanel({ store }: { store: Store }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const doExport = () => {
    downloadBackup(buildBackup(store.records, store.prefs, store.profiles, store.options));
    store.notify(`Backup exportado com ${store.records.length} etiqueta(s).`);
  };

  const doImport = async (file: File) => {
    setResult(null);
    try {
      const text = await file.text();
      const backup = parseBackup(text);
      const r = await importBackup(backup, {
        labels: store.records,
        profiles: store.profiles,
        preferences: store.prefs,
        options: store.options,
      });
      await store.reload();
      const parts = [
        `${r.added} etiqueta(s) nova(s) adicionada(s)`,
        `${r.duplicates} duplicata(s) idêntica(s) ignorada(s)`,
      ];
      if (r.conflicts)
        parts.push(
          `${r.conflicts} conflito(s): os registros existentes foram preservados e os importados entraram como novos`,
        );
      if (r.optionsAdded) parts.push(`${r.optionsAdded} opção(ões) de cadastros auxiliares adicionada(s)`);
      if (r.profilesAdded) parts.push(`${r.profilesAdded} perfil(is) de impressão adicionado(s)`);
      if (r.profilesKept) parts.push(`${r.profilesKept} perfil(is) já existente(s) mantido(s) com os ajustes atuais`);
      setResult({ ok: true, text: `Importação concluída: ${parts.join('; ')}.` });
    } catch (e) {
      setResult({
        ok: false,
        text: `Nada foi gravado. ${e instanceof Error ? e.message : 'Arquivo inválido.'}`,
      });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section className="panel" aria-labelledby="dados-title">
      <h2 id="dados-title">Dados e backup</h2>
      <p>
        As etiquetas, a unidade padrão, os cadastros auxiliares e os perfis de impressão ficam salvos <strong>somente neste navegador</strong>,
        neste computador. Nada é enviado para a internet.
      </p>
      <p>
        Exporte um backup com frequência. Com ele você recupera o repositório se o navegador for limpo, ou leva tudo
        para outro navegador ou computador usando “Importar backup”.
      </p>
      <p className="muted">
        {store.records.length} etiqueta(s) e {store.profiles.length} perfil(is) de impressão neste navegador.
      </p>
      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={doExport}>
          Exportar backup
        </button>
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          Importar backup
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-label="Arquivo de backup do SAMVAC"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) doImport(f);
          }}
        />
      </div>
      {result && (
        <p className={`alert ${result.ok ? 'alert-ok' : 'alert-error'}`} role="status">
          {result.text}
        </p>
      )}
      <p className="hint">
        A importação valida o arquivo inteiro antes de gravar. Registros novos são acrescentados, duplicatas idênticas
        são ignoradas e nenhum registro existente é substituído.
      </p>
    </section>
  );
}
