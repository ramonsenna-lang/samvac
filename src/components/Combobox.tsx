import { useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, Ref } from 'react';
import { cleanValue, optionKey, searchKeys } from '../lib/options';

export interface ComboOption {
  value: string;
  /** Rótulo de grupo (ex.: "Já usados com esta vacina"). Opções do mesmo grupo vêm juntas. */
  group?: string;
  /** Siglas e nomes alternativos: entram na pesquisa e aparecem discretamente na lista. */
  aliases?: string[];
  /** Observação mostrada só na lista (ex.: "Situações excepcionais"). */
  detail?: string;
}

interface Props {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  options: ComboOption[];
  /** Nome no singular para mensagens ("laboratório"). */
  noun: string;
  /** Salva o valor digitado nas opções para próximos cadastros. */
  onSaveOption?: (v: string) => Promise<void>;
  /** Texto do botão de salvar. */
  saveLabel?: string;
  /** Todas as opções conhecidas, para saber se o valor é novo (padrão: options). */
  knownOptions?: ComboOption[];
  /** Conteúdo entre o rótulo e a caixa (ex.: filtro por público). */
  toolbar?: ReactNode;
  inputRef?: Ref<HTMLInputElement>;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
}

/** Caixa de seleção pesquisável com digitação livre (padrão ARIA combobox + listbox). */
export function Combobox({
  id,
  label,
  value,
  onChange,
  options,
  noun,
  onSaveOption,
  saveLabel = 'Salvar para próximos cadastros',
  knownOptions,
  toolbar,
  inputRef,
  invalid,
  describedBy,
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [filterOn, setFilterOn] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const listId = useId();
  const statusId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);

  const key = optionKey(value);
  const filtered = useMemo(() => {
    if (!filterOn || !key) return options;
    return options.filter((o) => searchKeys(o).some((k) => k.includes(key)));
  }, [options, key, filterOn]);
  const known = knownOptions ?? options;
  const exact = known.find((o) => optionKey(o.value) === key);
  const byAlias = exact || !key ? undefined : known.find((o) => searchKeys(o).includes(key));
  const isNew = !!cleanValue(value) && !exact && !byAlias;
  const otherSpelling =
    exact && exact.value !== cleanValue(value) ? exact.value : byAlias ? byAlias.value : null;

  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
    setActive(-1);
    setSavedMsg('');
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(0);
      } else setActive((a) => Math.min(filtered.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      if (open && active >= 0 && filtered[active]) {
        e.preventDefault();
        choose(filtered[active].value);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    }
  };

  const save = async () => {
    if (!onSaveOption) return;
    setSaving(true);
    try {
      await onSaveOption(cleanValue(value));
      onChange(cleanValue(value));
      setSavedMsg(`“${cleanValue(value)}” salvo para próximos cadastros.`);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  let lastGroup: string | undefined;
  const descr = [describedBy, statusId].filter(Boolean).join(' ');

  return (
    <div
      className={`field combo ${className ?? ''}`}
      ref={wrapRef}
      onBlur={(e) => {
        if (!wrapRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <label htmlFor={id}>{label}</label>
      {toolbar}
      <div className="combo-box">
        <input
          id={id}
          ref={inputRef}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && filtered.length > 0}
          aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={invalid}
          aria-describedby={descr || undefined}
          autoComplete="off"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setFilterOn(true);
            setOpen(true);
            setActive(-1);
            setSavedMsg('');
          }}
          onFocus={() => setFilterOn(false)}
          onClick={() => {
            setFilterOn(false);
            setOpen(true);
          }}
          onKeyDown={onKey}
        />
        <button
          type="button"
          className="combo-toggle"
          tabIndex={-1}
          aria-label={`Mostrar opções de ${noun}`}
          onClick={() => {
            setFilterOn(false);
            setOpen((o) => !o);
          }}
        >
          ▾
        </button>
        {open && filtered.length > 0 && (
          <ul className="combo-list" id={listId} role="listbox" aria-label={`Opções de ${noun}`}>
            {filtered.map((o, i) => {
              const header = o.group && o.group !== lastGroup ? o.group : null;
              lastGroup = o.group;
              return [
                header && (
                  <li key={`g-${header}`} className="combo-group" role="presentation">
                    {header}
                  </li>
                ),
                <li
                  key={o.value}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={optionKey(o.value) === key}
                  className={`combo-opt${i === active ? ' active' : ''}${optionKey(o.value) === key ? ' selected' : ''}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(o.value)}
                  onMouseEnter={() => setActive(i)}
                >
                  <span className="combo-opt-name">{o.value}</span>
                  {o.aliases && o.aliases.length > 0 && (
                    <span className="combo-opt-alias"> · {o.aliases.join(' · ')}</span>
                  )}
                  {o.detail && <span className="combo-opt-detail">{o.detail}</span>}
                </li>,
              ];
            })}
          </ul>
        )}
      </div>
      <div id={statusId} className="combo-status" aria-live="polite">
        {savedMsg ? (
          <p className="hint combo-saved">{savedMsg}</p>
        ) : isNew ? (
          <div className="combo-new">
            <span className="hint">Valor novo: será usado só nesta etiqueta.</span>
            {onSaveOption && (
              <button type="button" className="btn btn-sm" onClick={save} disabled={saving}>
                {saveLabel}
              </button>
            )}
          </div>
        ) : otherSpelling ? (
          <div className="combo-new">
            <span className="hint">
              {byAlias ? `Corresponde a “${otherSpelling}”.` : `Já existe nas opções como “${otherSpelling}”.`}
            </span>
            <button type="button" className="btn btn-sm" onClick={() => choose(otherSpelling)}>
              Usar “{otherSpelling}”
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
