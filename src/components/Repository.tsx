import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Store } from '../App';
import type { LabelDraft, LabelRecord } from '../lib/types';
import { HIGHLIGHT_COLORS, colorHex, colorLabel, newId, normalizeDraft, normalizeLot, sameContent } from '../lib/types';
import { fitLabel, fitWarnings } from '../lib/fit';
import { Label } from './Label';
import { Combobox } from './Combobox';
import type { ComboOption } from './Combobox';
import type { OptionKind } from '../lib/options';
import { isActive, optionKey, sortOptions } from '../lib/options';
import { ALL_CATEGORIES, ALL_LABEL, CATEGORIES, categoryLabel } from '../lib/catalog';

type FormState = { kind: 'new' | 'edit'; id?: string; draft: LabelDraft; title: string } | null;

function norm(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function Repository({ store }: { store: Store }) {
  const [form, setForm] = useState<FormState>(null);
  const [query, setQuery] = useState('');

  const sorted = useMemo(
    () =>
      [...store.records].sort(
        (a, b) =>
          a.vaccine.localeCompare(b.vaccine, 'pt-BR', { sensitivity: 'base' }) ||
          a.lot.localeCompare(b.lot, 'pt-BR', { numeric: true }),
      ),
    [store.records],
  );
  const filtered = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return sorted;
    return sorted.filter((r) => norm(r.vaccine).includes(q) || norm(r.lot).includes(q));
  }, [sorted, query]);

  const openNew = () =>
    setForm({
      kind: 'new',
      title: 'Nova etiqueta',
      draft: { vaccine: '', lot: '', lab: '', unit: store.prefs.defaultUnit, color: null },
    });
  const openEdit = (r: LabelRecord) =>
    setForm({ kind: 'edit', id: r.id, title: `Editar ${r.vaccine}`, draft: pick(r) });
  const openNewLot = (r: LabelRecord) =>
    setForm({ kind: 'new', title: `Novo lote de ${r.vaccine}`, draft: { ...pick(r), lot: '' } });
  const openDuplicate = (r: LabelRecord) =>
    setForm({ kind: 'new', title: `Duplicar ${r.vaccine}`, draft: pick(r) });

  const remove = async (r: LabelRecord) => {
    if (!window.confirm(`Excluir a etiqueta "${r.vaccine}" — lote ${r.lot}?\n\nEssa ação não pode ser desfeita.`)) return;
    await store.removeRecord(r.id);
    if (form?.id === r.id) setForm(null);
    store.notify(`Etiqueta ${r.vaccine} — L:${r.lot} excluída.`);
  };

  const save = async (draft: LabelDraft) => {
    const d = normalizeDraft(draft);
    const twin = store.records.find((r) => r.id !== form?.id && sameContent(r, d));
    if (twin) return 'Já existe uma etiqueta com exatamente os mesmos dados. Altere o lote ou outro campo.';
    const now = new Date().toISOString();
    if (form?.kind === 'edit' && form.id) {
      const prev = store.recordMap.get(form.id);
      await store.saveRecord({ ...(prev as LabelRecord), ...d, updatedAt: now });
      store.notify(`Etiqueta ${d.vaccine} — L:${d.lot} atualizada.`);
    } else {
      await store.saveRecord({ id: newId(), ...d, createdAt: now, updatedAt: now });
      store.notify(`Etiqueta ${d.vaccine} — L:${d.lot} salva no repositório.`);
    }
    setForm(null);
    return null;
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Repositório</h1>
          <p className="muted">
            Vacinas e lotes salvos neste navegador. {store.records.length}{' '}
            {store.records.length === 1 ? 'etiqueta cadastrada' : 'etiquetas cadastradas'}.
          </p>
        </div>
        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={openNew}>
            + Nova etiqueta
          </button>
          <button type="button" className="btn btn-accent" onClick={() => store.go('builder')}>
            Montar folha
            {store.sheetItems.length > 0 && <span className="badge badge-light">{store.sheetItems.length}</span>}
          </button>
        </div>
      </div>

      {form && (
        <LabelForm
          key={`${form.kind}-${form.id ?? ''}-${form.title}`}
          state={form}
          store={store}
          profile={store.profile}
          onCancel={() => setForm(null)}
          onSave={save}
        />
      )}

      <div className="search">
        <label htmlFor="busca" className="sr-only">
          Pesquisar por vacina ou lote
        </label>
        <input
          id="busca"
          type="search"
          placeholder="Pesquisar por vacina ou lote"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {store.records.length === 0 ? (
        <div className="empty">
          <h2>O repositório está vazio</h2>
          <p>Cadastre a primeira vacina e o lote para começar a montar folhas de etiquetas.</p>
          <button type="button" className="btn btn-primary" onClick={openNew}>
            + Nova etiqueta
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <p className="muted">Nenhuma etiqueta encontrada para “{query}”.</p>
      ) : (
        <ul className="record-list" aria-label="Etiquetas cadastradas">
          {filtered.map((r) => {
            const inSheet = store.sheetItems.find((i) => i.recordId === r.id);
            return (
              <li key={r.id} className="record">
                <div className="record-preview" aria-hidden="true">
                  <div className="zoom-2">
                    <Label data={r} profile={store.profile} />
                  </div>
                </div>
                <div className="record-info">
                  <h3>
                    {colorHex(r.color) && (
                      <span className="swatch" style={{ background: colorHex(r.color)! }} title={colorLabel(r.color)} />
                    )}
                    {r.vaccine}
                  </h3>
                  <dl>
                    <div>
                      <dt>Lote</dt>
                      <dd className="mono">{r.lot}</dd>
                    </div>
                    <div>
                      <dt>Laboratório</dt>
                      <dd>{r.lab || '—'}</dd>
                    </div>
                    <div>
                      <dt>Unidade</dt>
                      <dd>{r.unit || '—'}</dd>
                    </div>
                  </dl>
                  {inSheet && <p className="in-sheet">Na folha: {inSheet.copies} cópia(s)</p>}
                </div>
                <div className="record-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      store.addToSheet(r.id, 1);
                      store.notify(`${r.vaccine} — L:${r.lot} adicionada à folha.`);
                    }}
                  >
                    Adicionar à folha
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => openNewLot(r)}>
                    Novo lote
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => openEdit(r)}>
                    Editar etiqueta
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => openDuplicate(r)}>
                    Duplicar
                  </button>
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(r)}>
                    Excluir
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function pick(r: LabelRecord): LabelDraft {
  return { vaccine: r.vaccine, lot: r.lot, lab: r.lab, unit: r.unit, color: r.color };
}

function LabelForm({
  state,
  store,
  profile,
  onCancel,
  onSave,
}: {
  state: NonNullable<FormState>;
  store: Store;
  profile: Store['profile'];
  onCancel: () => void;
  onSave: (d: LabelDraft) => Promise<string | null>;
}) {
  const [d, setD] = useState<LabelDraft>(state.draft);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  const lotRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    (state.draft.vaccine && !state.draft.lot ? lotRef : firstRef).current?.focus({ preventScroll: true });
  }, [state]);

  const preview: LabelDraft = { ...d, lot: normalizeLot(d.lot) };
  const warnings = fitWarnings(fitLabel(preview, profile));
  const missingVaccine = !d.vaccine.trim();
  const missingLot = !normalizeLot(d.lot);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (missingVaccine || missingLot) {
      (missingVaccine ? firstRef : lotRef).current?.focus();
      return;
    }
    setSaving(true);
    try {
      const err = await onSave(d);
      setError(err);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  const set = (k: keyof LabelDraft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  const setVal = (k: 'vaccine' | 'lab' | 'unit') => (v: string) => setD((prev) => ({ ...prev, [k]: v }));

  // Só opções ativas entram nas sugestões; desativadas ficam guardadas para o histórico.
  const byKind = (kind: OptionKind): ComboOption[] =>
    sortOptions(store.options.filter((o) => o.kind === kind && isActive(o))).map((o) => ({ value: o.value }));
  const [category, setCategory] = useState<string>(ALL_CATEGORIES);
  const allVaccines = useMemo(
    () =>
      sortOptions(store.options.filter((o) => o.kind === 'vaccine' && isActive(o))).map((o) => ({
        value: o.value,
        aliases: o.aliases,
        categories: o.categories ?? [],
        notes: o.categoryNotes ?? {},
      })),
    [store.options],
  );
  const vaccineOptions: ComboOption[] = useMemo(
    () =>
      allVaccines
        .filter((o) => category === ALL_CATEGORIES || o.categories.includes(category))
        .map((o) => ({
          value: o.value,
          aliases: o.aliases,
          detail:
            category === ALL_CATEGORIES
              ? Object.values(o.notes).length
                ? Object.entries(o.notes)
                    .map(([c, n]) => `${categoryLabel(c)}: ${n}`)
                    .join(' · ')
                : undefined
              : o.notes[category],
        })),
    [allVaccines, category],
  );
  const unitOptions = useMemo(() => byKind('unit'), [store.options]); // eslint-disable-line
  // Laboratórios: os já usados com a vacina escolhida aparecem primeiro (somente opções da lista).
  const labOptions = useMemo(() => {
    const all = byKind('lab');
    const vk = optionKey(d.vaccine);
    if (!vk) return all;
    const used = new Set(store.records.filter((r) => optionKey(r.vaccine) === vk).map((r) => optionKey(r.lab)));
    const first = all.filter((o) => used.has(optionKey(o.value)));
    if (first.length === 0) return all;
    return [
      ...first.map((o) => ({ ...o, group: 'Já usados com esta vacina' })),
      ...all.filter((o) => !used.has(optionKey(o.value))).map((o) => ({ ...o, group: 'Outros laboratórios' })),
    ];
  }, [store.options, store.records, d.vaccine]); // eslint-disable-line
  const saveOpt = (kind: OptionKind) => async (v: string) => {
    const extra = kind === 'vaccine' && category !== ALL_CATEGORIES ? { categories: [category] } : undefined;
    const { created, option } = await store.addOption(kind, v, extra);
    if (!created) store.notify(`“${option.value}” já estava nas opções.`);
  };

  return (
    <form className="panel form-panel" ref={ref} onSubmit={submit} noValidate aria-labelledby="form-title">
      <h2 id="form-title">{state.title}</h2>
      <div className="form-grid">
        <div className="fields">
          <Combobox
            id="f-vaccine"
            label={
              <>
                Nome da vacina <span className="req">obrigatório</span>
              </>
            }
            noun="vacina"
            value={d.vaccine}
            onChange={setVal('vaccine')}
            options={vaccineOptions}
            knownOptions={allVaccines}
            onSaveOption={saveOpt('vaccine')}
            saveLabel="Salvar no catálogo"
            toolbar={
              <div className="cat-filter" role="group" aria-label="Filtrar vacinas por público">
                {[{ id: ALL_CATEGORIES, label: ALL_LABEL }, ...CATEGORIES].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip${category === c.id ? ' active' : ''}`}
                    aria-pressed={category === c.id}
                    onClick={() => {
                      setCategory(c.id);
                      firstRef.current?.focus();
                      firstRef.current?.click();
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            }
            inputRef={firstRef}
            invalid={touched && missingVaccine}
            describedBy={touched && missingVaccine ? 'e-vaccine' : undefined}
          />
          {touched && missingVaccine && (
            <p className="field-error field-error-after" id="e-vaccine">
              Informe o nome da vacina.
            </p>
          )}
          <div className="field">
            <label htmlFor="f-lot">
              Lote <span className="req">obrigatório</span>
            </label>
            <input
              id="f-lot"
              ref={lotRef}
              value={d.lot}
              onChange={set('lot')}
              autoComplete="off"
              spellCheck={false}
              inputMode="text"
              className="mono"
              aria-invalid={touched && missingLot}
              aria-describedby={`h-lot${touched && missingLot ? ' e-lot' : ''}`}
            />
            <p className="hint" id="h-lot">
              Digite só o código, como está no frasco. O “L:” é colocado automaticamente na impressão.
            </p>
            {touched && missingLot && (
              <p className="field-error" id="e-lot">
                Informe o lote.
              </p>
            )}
          </div>
          <Combobox
            id="f-lab"
            label="Laboratório"
            noun="laboratório"
            value={d.lab}
            onChange={setVal('lab')}
            options={labOptions}
            onSaveOption={saveOpt('lab')}
          />
          <Combobox
            id="f-unit"
            label="Unidade de saúde"
            noun="unidade de saúde"
            value={d.unit}
            onChange={setVal('unit')}
            options={unitOptions}
            onSaveOption={saveOpt('unit')}
          />
          <fieldset className="field colors">
            <legend>Destaque do nome da vacina</legend>
            <div className="color-options">
              {[{ key: '', label: 'Sem destaque', hex: '' }, ...HIGHLIGHT_COLORS].map((c) => (
                <label key={c.key || 'none'} className={`color-opt${(d.color ?? '') === c.key ? ' selected' : ''}`}>
                  <input
                    type="radio"
                    name="color"
                    value={c.key}
                    checked={(d.color ?? '') === c.key}
                    onChange={() => setD({ ...d, color: c.key || null })}
                  />
                  <span
                    className={`swatch${c.hex ? '' : ' swatch-none'}`}
                    style={c.hex ? { background: c.hex } : undefined}
                    aria-hidden="true"
                  />
                  {c.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="form-preview">
          <p className="preview-title">Prévia da etiqueta (ampliada)</p>
          <div className="preview-stage">
            <div className="zoom-4">
              <Label data={preview} profile={profile} className="lbl-outline" />
            </div>
          </div>
          <p className="hint">
            Tamanho real: {profile.labelWidth.toLocaleString('pt-BR')} × {profile.labelHeight.toLocaleString('pt-BR')}{' '}
            mm.
          </p>
          {warnings.length > 0 && (
            <ul className="fit-warnings" aria-live="polite">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          {d.color && (
            <p className="hint">
              Cor de destaque: se ela não aparecer na impressão, ative “Gráficos de fundo” nas opções do navegador.
            </p>
          )}
        </div>
      </div>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {state.kind === 'edit' ? 'Salvar alterações' : 'Salvar no repositório'}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
