import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Store } from '../App';
import type { OptionItem, OptionKind } from '../lib/options';
import { OPTION_KINDS, cleanValue, sortOptions } from '../lib/options';

/** Configurações → Cadastros auxiliares: listas de sugestões do formulário "Nova etiqueta". */
export function AuxLists({ store }: { store: Store }) {
  const [tab, setTab] = useState<OptionKind>('vaccine');
  return (
    <section className="panel" aria-labelledby="aux-title">
      <h2 id="aux-title">Cadastros auxiliares</h2>
      <p className="muted">
        Opções sugeridas nos campos Nome da vacina, Laboratório e Unidade de saúde. Alterar ou remover uma opção muda só
        as sugestões: as etiquetas já salvas mantêm o texto gravado no próprio cadastro.
      </p>
      <div className="tabs" role="tablist" aria-label="Listas de opções">
        {OPTION_KINDS.map((k) => {
          const n = store.options.filter((o) => o.kind === k.kind).length;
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
          <OptionList store={store} kind={k.kind} singular={k.singular} />
        </div>
      ))}
    </section>
  );
}

function OptionList({ store, kind, singular }: { store: Store; kind: OptionKind; singular: string }) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const items = sortOptions(store.options.filter((o) => o.kind === kind));

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const v = cleanValue(text);
    if (!v) return;
    const { created, option } = await store.addOption(kind, v);
    setMsg(
      created
        ? { ok: true, text: `“${option.value}” adicionado.` }
        : { ok: false, text: `Já existe “${option.value}” (sem contar maiúsculas, acentos e espaços).` },
    );
    if (created) setText('');
  };

  return (
    <div className="aux-list">
      <form className="aux-add" onSubmit={add}>
        <label htmlFor={`add-${kind}`} className="sr-only">
          Nova opção de {singular}
        </label>
        <input
          id={`add-${kind}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Adicionar ${singular}`}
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
      {items.length === 0 ? (
        <p className="muted">Nenhuma opção cadastrada.</p>
      ) : (
        <ul className="aux-items">
          {items.map((o) => (
            <OptionRow key={o.id} store={store} option={o} singular={singular} />
          ))}
        </ul>
      )}
    </div>
  );
}

function OptionRow({ store, option, singular }: { store: Store; option: OptionItem; singular: string }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(option.value);
  const [error, setError] = useState<string | null>(null);
  const inUse = store.records.filter(
    (r) => (option.kind === 'vaccine' ? r.vaccine : option.kind === 'lab' ? r.lab : r.unit) === option.value,
  ).length;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const err = await store.renameOption(option.id, text);
    setError(err);
    if (!err) {
      setEditing(false);
      store.notify('Opção atualizada. Etiquetas já salvas não foram alteradas.');
    }
  };

  const remove = async () => {
    if (
      !window.confirm(
        `Remover “${option.value}” das opções de ${singular}?\n\nAs etiquetas já salvas continuam com esse texto.`,
      )
    )
      return;
    await store.removeOption(option.id);
    store.notify(`“${option.value}” removido das opções.`);
  };

  if (editing) {
    return (
      <li className="aux-item">
        <form className="aux-edit" onSubmit={save}>
          <label htmlFor={`edit-${option.id}`} className="sr-only">
            Editar {singular}
          </label>
          <input
            id={`edit-${option.id}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
            aria-invalid={!!error}
            aria-describedby={error ? `err-${option.id}` : undefined}
          />
          <button type="submit" className="btn btn-sm btn-primary">
            Salvar
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setEditing(false);
              setText(option.value);
              setError(null);
            }}
          >
            Cancelar
          </button>
        </form>
        {error && (
          <p className="field-error" id={`err-${option.id}`}>
            {error}
          </p>
        )}
      </li>
    );
  }

  return (
    <li className="aux-item">
      <span className="aux-value">
        {option.value}
        {inUse > 0 && (
          <span className="muted aux-use">
            {' '}
            · em {inUse} etiqueta{inUse === 1 ? '' : 's'}
          </span>
        )}
      </span>
      <span className="aux-actions">
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setEditing(true)}
          aria-label={`Editar ${option.value}`}
        >
          Editar
        </button>
        <button
          type="button"
          className="btn btn-sm btn-danger"
          onClick={remove}
          aria-label={`Remover ${option.value}`}
        >
          Remover
        </button>
      </span>
    </li>
  );
}
