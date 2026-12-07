import { useMemo, useState } from 'react';
import type { Store } from '../App';
import type { Sheet } from '../lib/layout';
import { totalCopies } from '../lib/layout';
import { capacity, checkGrid } from '../lib/profiles';
import { colorHex } from '../lib/types';
import { SheetPage } from './SheetPage';
import { PrintHelp } from './PrintHelp';

export function Builder({ store, sheets }: { store: Store; sheets: Sheet[] }) {
  const [query, setQuery] = useState('');
  const [zoom, setZoom] = useState(() => (window.innerWidth < 720 ? 0.4 : 0.8));
  const cap = capacity(store.profile);
  const total = totalCopies(store.sheetItems, store.recordMap);
  const grid = checkGrid(store.profile);
  const hasColor = store.sheetItems.some((i) => store.recordMap.get(i.recordId)?.color);

  const available = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...store.records]
      .filter((r) => !q || r.vaccine.toLowerCase().includes(q) || r.lot.toLowerCase().includes(q))
      .sort((a, b) => a.vaccine.localeCompare(b.vaccine, 'pt-BR') || a.lot.localeCompare(b.lot, 'pt-BR'));
  }, [store.records, query]);

  const setCopies = (id: string, copies: number) =>
    store.setSheetItems(store.sheetItems.map((i) => (i.recordId === id ? { ...i, copies } : i)));

  const startFree = cap - store.startPosition + 1;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Montar folha</h1>
          <p className="muted">
            Folha {store.profile.name}. Misture vacinas e lotes e defina as cópias de cada um.
          </p>
        </div>
      </div>

      <div className="builder">
        <section className="builder-controls" aria-label="Seleção de etiquetas">
          <div className="panel">
            <h2>Na folha</h2>
            {store.sheetItems.length === 0 ? (
              <p className="muted">Nenhuma etiqueta adicionada. Escolha abaixo ou no Repositório.</p>
            ) : (
              <ul className="sheet-items">
                {store.sheetItems.map((item) => {
                  const r = store.recordMap.get(item.recordId);
                  if (!r) return null;
                  const id = `copies-${r.id}`;
                  return (
                    <li key={r.id}>
                      <div className="si-name">
                        {colorHex(r.color) && <span className="swatch" style={{ background: colorHex(r.color)! }} />}
                        <span>
                          <strong>{r.vaccine}</strong> <span className="mono">L:{r.lot}</span>
                        </span>
                      </div>
                      <div className="si-qty">
                        <label htmlFor={id}>Cópias</label>
                        <button
                          type="button"
                          className="btn btn-sm btn-icon"
                          aria-label={`Diminuir cópias de ${r.vaccine} ${r.lot}`}
                          onClick={() => setCopies(r.id, Math.max(1, item.copies - 1))}
                        >
                          −
                        </button>
                        <input
                          id={id}
                          type="number"
                          min={1}
                          max={9999}
                          inputMode="numeric"
                          value={item.copies}
                          onChange={(e) => setCopies(r.id, Math.max(1, Math.min(9999, Number(e.target.value) || 1)))}
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-icon"
                          aria-label={`Aumentar cópias de ${r.vaccine} ${r.lot}`}
                          onClick={() => setCopies(r.id, Math.min(9999, item.copies + 1))}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() =>
                            store.setSheetItems(store.sheetItems.filter((i) => i.recordId !== r.id))
                          }
                          aria-label={`Retirar ${r.vaccine} ${r.lot} da folha`}
                        >
                          Retirar
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="totals" aria-live="polite">
              <div>
                <span className="total-num">{total}</span> {total === 1 ? 'etiqueta' : 'etiquetas'}
              </div>
              <div>
                <span className="total-num">{sheets.length}</span> {sheets.length === 1 ? 'página' : 'páginas'}
              </div>
            </div>

            <div className="field field-inline">
              <label htmlFor="start-pos">Primeira posição livre</label>
              <input
                id="start-pos"
                type="number"
                min={1}
                max={cap}
                value={store.startPosition}
                onChange={(e) => store.setStartPosition(Math.max(1, Math.min(cap, Number(e.target.value) || 1)))}
              />
            </div>
            <p className="hint">
              Use quando a folha já tiver etiquetas retiradas. Também é possível clicar na posição da prévia. A
              primeira folha tem {startFree} {startFree === 1 ? 'posição disponível' : 'posições disponíveis'}; as
              seguintes começam na posição 1.
            </p>

            {!grid.ok && (
              <div className="alert alert-error" role="alert">
                A grade não cabe na folha. Corrija em Configurações de impressão antes de imprimir.
              </div>
            )}
            {hasColor && (
              <p className="alert alert-info">
                Há etiquetas com cor de destaque. Se a cor não sair, ative “Gráficos de fundo” na janela de impressão.
              </p>
            )}

            <div className="print-actions">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                disabled={total === 0 || !grid.ok}
                onClick={() => store.print({ kind: 'sheets' })}
              >
                Imprimir ou salvar em PDF
              </button>
              {store.sheetItems.length > 0 && (
                <button type="button" className="btn btn-ghost" onClick={() => store.setSheetItems([])}>
                  Limpar folha
                </button>
              )}
            </div>
            <PrintHelp profile={store.profile} />
          </div>

          <div className="panel">
            <h2>Adicionar do repositório</h2>
            <label htmlFor="busca-folha" className="sr-only">
              Pesquisar por vacina ou lote
            </label>
            <input
              id="busca-folha"
              type="search"
              placeholder="Pesquisar por vacina ou lote"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {store.records.length === 0 ? (
              <p className="muted">
                O repositório está vazio.{' '}
                <button type="button" className="link" onClick={() => store.go('repository')}>
                  Cadastrar etiqueta
                </button>
              </p>
            ) : (
              <ul className="pick-list">
                {available.map((r) => (
                  <li key={r.id}>
                    <span>
                      {colorHex(r.color) && <span className="swatch" style={{ background: colorHex(r.color)! }} />}
                      <strong>{r.vaccine}</strong> <span className="mono">L:{r.lot}</span>
                      {r.lab && <span className="muted"> · {r.lab}</span>}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => store.addToSheet(r.id, 1)}
                      aria-label={`Adicionar ${r.vaccine} lote ${r.lot} à folha`}
                    >
                      + Adicionar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="builder-preview" aria-label="Prévia das folhas">
          <div className="preview-toolbar">
            <h2>Prévia</h2>
            <div className="zoom-ctrl">
              <label htmlFor="zoom">Ampliação</label>
              <input
                id="zoom"
                type="range"
                min={0.3}
                max={1.5}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
              <span className="mono">{Math.round(zoom * 100)}%</span>
              <button type="button" className="btn btn-sm" onClick={() => setZoom(zoom >= 1 ? 0.6 : 1.2)}>
                {zoom >= 1 ? 'Reduzir' : 'Ampliar'}
              </button>
            </div>
          </div>
          <p className="hint">
            Contornos e números aparecem só na tela. Clique em uma posição vazia da primeira folha para começar nela.
          </p>
          <div className="sheets-scroll">
            {(sheets.length ? sheets : [{ labels: [] }]).map((s, i) => (
              <figure key={i} className="sheet-figure">
                <figcaption>
                  Página {i + 1} de {Math.max(1, sheets.length)} · {s.labels.length} etiqueta(s)
                </figcaption>
                <div
                  className="sheet-scale"
                  style={{
                    width: `${store.profile.paperWidth * zoom}mm`,
                    height: `${(store.profile.paperHeight - 1) * zoom}mm`,
                  }}
                >
                  <div style={{ transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
                    <SheetPage
                      profile={store.profile}
                      labels={s.labels}
                      mode="preview"
                      pageNumber={i + 1}
                      startPosition={i === 0 ? store.startPosition : undefined}
                      onPickStart={i === 0 ? store.setStartPosition : undefined}
                    />
                  </div>
                </div>
              </figure>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
