import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Store } from '../App';
import type { OptionItem, OptionKind } from '../lib/options';
import { OPTION_KINDS, cleanValue, isActive, optionKey, parseAliases, sortOptions } from '../lib/options';
import { ALL_CATEGORIES, ALL_LABEL, CATALOG_SOURCE, CATEGORIES, categoryLabel } from '../lib/catalog';

/** Configurações → Cadastros auxiliares: listas de sugestões do formulário "Nova etiqueta". */
export function AuxLists({ store }: { store: Store }) {
  const [tab, setTab] = useState<OptionKind>('vaccine');
  return (
    <section className="panel" aria-labelledby="aux-title">
      <h2 id="aux-title">Cadastros auxiliares</h2>
      <p className="muted">
        Opções sugeridas nos campos Nome da vacina, Laboratório e Unidade de saúde. Editar ou desativar uma opção muda
        só as sugestões para cadastros futuros: as etiquetas já salvas mantêm o texto gravado no próprio cadastro.
      </p>
      <div className="tabs" role="tablist" aria-label="Listas de opções">
        {OPTION_KINDS.map((k) => {
          const n = store.options.filter((o) => o.kind === k.kind && isActive(o)).length;
          return (
            <button
              key={k.kind}
              type="button"
              role="tab"
              id={`tab-${k.kind}`}
              aria-selected={tab === k.kind}
              aria-controls={`panel-${k.kind}`}
              className={`tab${tab === k.kind ? ' active' : ''}`}
              onClick={() => setTab(k.kind)}
            >
              {k.label} <span className="tab-count">{n}</span>
            </button>
          );
        })}
      </div>
      {OPTION_KINDS.filter((k) => k.kind === tab).map((k) => (
        <div key={k.kind} role="tabpanel" id={`panel-${k.kind}`} aria-labelledby={`tab-${k.kind}`}>
          {k.kind === 'vaccine' && (
            <p className="catalog-source">
              Referência:{' '}
              <a href={CATALOG_SOURCE.href} target="_blank" rel="noopener noreferrer">
                {CATALOG_SOURCE.label}
              </a>
              . As categorias só organizam a busca: não indicam doses nem bloqueiam cadastros, e não saem na etiqueta.
            </p>
          )}
          <OptionList store={store} kind={k.kind} singular={k.singular} />
        </div>
      ))}
    </section>
  );
}

function OptionList({ store, kind, singular }: { store: Store; kind: OptionKind; singular: string }) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const [showInactive, setShowInactive] = useState(false);
  const isVaccine = kind === 'vaccine';
  const all = sortOptions(store.options.filter((o) => o.kind === kind));
  const inactiveCount = all.filter((o) => !isActive(o)).length;
  const items = all.filter(
    (o) =>
      (showInactive || isActive(o)) &&
      (!isVaccine || category === ALL_CATEGORIES || (o.categories ?? []).includes(category)),
  );

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const v = cleanValue(text);
    if (!v) return;
    const { created, option } = await store.addOption(
      kind,
      v,
      isVaccine && category !== ALL_CATEGORIES ? { categories: [category] } : undefined,
    );
    setMsg(
      created
        ? { ok: true, text: `“${option.value}” adicionado.` }
        : { ok: false, text: `Já existe “${option.value}” (sem contar maiúsculas, acentos e espaços).` },
    );
    if (created) setText('');
  };

  return (
    <div className="aux-list">
      {isVaccine && (
        <div className="cat-filter" role="group" aria-label="Filtrar catálogo por público">
          {[{ id: ALL_CATEGORIES, label: ALL_LABEL }, ...CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip${category === c.id ? ' active' : ''}`}
              aria-pressed={category === c.id}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      <form className="aux-add" onSubmit={add}>
        <label htmlFor={`add-${kind}`} className="sr-only">
          Nova opção de {singular}
        </label>
        <input
          id={`add-${kind}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            isVaccine && category !== ALL_CATEGORIES
              ? `Adicionar vacina em ${categoryLabel(category)}`
              : `Adicionar ${singular}`
          }
          autoComplete="off"
        />
        <button type="submit" className="btn btn-primary" disabled={!cleanValue(text)}>
          Adicionar
        </button>
      </form>
      {msg && (
        <p className={`alert ${msg.ok ? 'alert-ok' : 'alert-warn'}`} role="status">
          {msg.text}
        </p>
      )}
      {inactiveCount > 0 && (
        <label className="check check-sm">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Mostrar desativadas ({inactiveCount})
        </label>
      )}
      {items.length === 0 ? (
        <p className="muted">Nenhuma opção nesta lista.</p>
      ) : (
        <ul className={`aux-items${isVaccine ? ' aux-items-wide' : ''}`}>
          {items.map((o) => (
            <OptionRow key={o.id} store={store} option={o} singular={singular} />
          ))}
        </ul>
      )}
    </div>
  );
}

function OptionRow({ store, option, singular }: { store: Store; option: OptionItem; singular: string }) {
  const isVaccine = option.kind === 'vaccine';
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(option.value);
  const [aliases, setAliases] = useState((option.aliases ?? []).join('; '));
  const [cats, setCats] = useState<string[]>(option.categories ?? []);
  const [error, setError] = useState<string | null>(null);
  const active = isActive(option);
  const inUse = store.records.filter(
    (r) =>
      optionKey(option.kind === 'vaccine' ? r.vaccine : option.kind === 'lab' ? r.lab : r.unit) === option.key,
  ).length;

  const startEdit = () => {
    setName(option.value);
    setAliases((option.aliases ?? []).join('; '));
    setCats(option.categories ?? []);
    setError(null);
    setEditing(true);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const err = await store.updateOption(
      option.id,
      isVaccine ? { value: name, aliases: parseAliases(aliases), categories: cats } : { value: name },
    );
    setError(err);
    if (!err) {
      setEditing(false);
      store.notify('Opção atualizada. Etiquetas já salvas não foram alteradas.');
    }
  };

  const toggleActive = async () => {
    await store.updateOption(option.id, { active: !active });
    store.notify(
      active
        ? `“${option.value}” desativada: saiu das sugestões. Etiquetas salvas não mudam.`
        : `“${option.value}” reativada.`,
    );
  };

  const isDefaultUnit = option.kind === 'unit' && optionKey(store.prefs.defaultUnit) === option.key;
  const remove = async () => {
    if (
      !window.confirm(
        `Excluir “${option.value}” da lista de ${singular}?\n\n` +
          'A opção sai das sugestões e não volta ao recarregar. As etiquetas já salvas continuam com esse texto.' +
          (isDefaultUnit ? '\n\nEla é a unidade padrão: a preferência será limpa para você escolher outra.' : ''),
      )
    )
      return;
    await store.removeOption(option.id);
    if (!isDefaultUnit) store.notify(`“${option.value}” excluída das opções.`);
  };

  if (editing) {
    return (
      <li className="aux-item aux-item-edit">
        <form className="aux-edit-form" onSubmit={save}>
          <div className="field">
            <label htmlFor={`edit-${option.id}`}>Nome {isVaccine && '(é o que sai na etiqueta)'}</label>
            <input
              id={`edit-${option.id}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              aria-invalid={!!error}
              aria-describedby={error ? `err-${option.id}` : undefined}
            />
          </div>
          {isVaccine && (
            <>
              <div className="field">
                <label htmlFor={`alias-${option.id}`}>Siglas e nomes alternativos</label>
                <input
                  id={`alias-${option.id}`}
                  value={aliases}
                  onChange={(e) => setAliases(e.target.value)}
                  aria-describedby={`alias-h-${option.id}`}
                />
                <p className="hint" id={`alias-h-${option.id}`}>
                  Separe com ponto e vírgula. Usados só na pesquisa, por exemplo: VIP; Pólio.
                </p>
              </div>
              <fieldset className="field">
                <legend>Categorias (público)</legend>
                <div className="cat-checks">
                  {CATEGORIES.map((c) => (
                    <label key={c.id} className="check check-sm">
                      <input
                        type="checkbox"
                        checked={cats.includes(c.id)}
                        onChange={(e) =>
                          setCats(e.target.checked ? [...cats, c.id] : cats.filter((x) => x !== c.id))
                        }
                      />
                      {c.label}
                    </label>
                  ))}
                </div>
                <p className="hint">Sem categoria, a vacina aparece só em “{ALL_LABEL}”.</p>
              </fieldset>
            </>
          )}
          {error && (
            <p className="field-error" id={`err-${option.id}`}>
              {error}
            </p>
          )}
          <div className="aux-actions">
            <button type="submit" className="btn btn-sm btn-primary">
              Salvar
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`aux-item${active ? '' : ' aux-inactive'}`}>
      <span className="aux-value">
        {option.value}
        {!active && <span className="tag-off">Desativada</span>}
        {isDefaultUnit && <span className="cat-tag">Padrão</span>}
        {option.catalogId && <span className="cat-tag cat-tag-none">Catálogo</span>}
        {isVaccine && option.aliases && option.aliases.length > 0 && (
          <span className="aux-aliases"> · {option.aliases.join(' · ')}</span>
        )}
        {inUse > 0 && (
          <span className="muted aux-use">
            {' '}
            · em {inUse} etiqueta{inUse === 1 ? '' : 's'}
          </span>
        )}
        {isVaccine && (
          <span className="aux-cats">
            {(option.categories ?? []).length === 0 ? (
              <span className="cat-tag cat-tag-none">Sem categoria</span>
            ) : (
              (option.categories ?? []).map((c) => (
                <span key={c} className="cat-tag">
                  {categoryLabel(c)}
                  {option.categoryNotes?.[c] ? ` (${option.categoryNotes[c]})` : ''}
                </span>
              ))
            )}
          </span>
        )}
      </span>
      <span className="aux-actions">
        <button type="button" className="btn btn-sm" onClick={startEdit} aria-label={`Editar ${option.value}`}>
          Editar
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={toggleActive}
          aria-label={`${active ? 'Desativar' : 'Reativar'} ${option.value}`}
        >
          {active ? 'Desativar' : 'Reativar'}
        </button>
        {!option.catalogId && (
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={remove}
            aria-label={`Excluir ${option.value}`}
          >
            Excluir
          </button>
        )}
      </span>
    </li>
  );
}
