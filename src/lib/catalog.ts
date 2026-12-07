import type { OptionItem } from './options';
import { makeOption, optionKey } from './options';

/**
 * Junta o catálogo às opções de vacina existentes, de forma idempotente:
 * - entrada já ligada ao catálogo (mesmo catalogId): nada muda (preserva edições e desativações);
 * - opção existente com o mesmo nome, ou cujo nome é exatamente a sigla ou "Nome (SIGLA)":
 *   é ligada à entrada, mantendo a grafia da usuária e acrescentando siglas e categorias;
 * - em caso de dúvida (mais de uma opção compatível), cria uma entrada separada.
 */
export function mergeCatalog(existing: OptionItem[]): OptionItem[] {
  const vaccines = existing.filter((o) => o.kind === 'vaccine');
  const linked = new Set(vaccines.map((o) => o.catalogId).filter(Boolean));
  const claimed = new Set<string>();
  const out: OptionItem[] = [];
  for (const entry of CATALOG) {
    if (linked.has(entry.id)) continue;
    const keys = new Set([
      optionKey(entry.name),
      ...entry.aliases.map(optionKey),
      ...entry.aliases.map((a) => optionKey(`${entry.name} (${a})`)),
    ]);
    const free = vaccines.filter((o) => !o.catalogId && !claimed.has(o.id));
    const byName = free.filter((o) => o.key === optionKey(entry.name));
    const byAlias = free.filter((o) => keys.has(o.key));
    // Nome igual é correspondência segura; por sigla, só se houver uma única opção compatível.
    const matches = byName.length === 1 ? byName : byAlias.length === 1 ? byAlias : [];
    const now = new Date().toISOString();
    if (matches.length === 1) {
      const m = matches[0];
      claimed.add(m.id);
      const aliases = [...(m.aliases ?? [])];
      for (const a of [entry.name, ...entry.aliases])
        if (optionKey(a) !== m.key && !aliases.some((x) => optionKey(x) === optionKey(a))) aliases.push(a);
      out.push({
        ...m,
        catalogId: entry.id,
        aliases,
        categories: [...new Set([...(m.categories ?? []), ...entry.categories])],
        categoryNotes: { ...(entry.notes ?? {}), ...(m.categoryNotes ?? {}) },
        updatedAt: now,
      });
    } else {
      // Sem correspondência, ou mais de uma opção compatível pela sigla (dúvida):
      // cria a entrada do catálogo e mantém as opções da usuária separadas.
      out.push({
        ...makeOption('vaccine', entry.name),
        catalogId: entry.id,
        aliases: [...entry.aliases],
        categories: [...entry.categories],
        categoryNotes: { ...(entry.notes ?? {}) },
      });
    }
  }
  return out;
}
/**
 * Catálogo inicial de vacinas, organizado por público.
 * Referência: Calendário Nacional de Vacinação 2026 — Ministério da Saúde.
 * As categorias só organizam a busca: não há cálculo de doses, recomendação individual
 * nem bloqueio de cadastro. Categorias e observações nunca saem na etiqueta.
 */

export const CATALOG_VERSION = 1;

export const CATALOG_SOURCE = {
  label: 'Calendário Nacional de Vacinação 2026 — Ministério da Saúde',
  href: 'https://www.gov.br/saude/pt-br/vacinacao/calendario',
};

export interface Category {
  id: string;
  label: string;
}

export const CATEGORIES: Category[] = [
  { id: 'recem-nascido', label: 'Recém-nascido' },
  { id: 'crianca', label: 'Criança' },
  { id: 'adolescente', label: 'Adolescente e jovem' },
  { id: 'adulto', label: 'Adulto' },
  { id: 'gestante', label: 'Gestante' },
  { id: 'idoso', label: 'Pessoa idosa' },
  { id: 'especiais', label: 'Grupos e situações especiais' },
];

export const ALL_CATEGORIES = 'todas';
export const ALL_LABEL = 'Geral / Todas';

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export interface CatalogEntry {
  /** Identificador estável: nunca muda entre versões do app. */
  id: string;
  /** Nome exibido e impresso na etiqueta. */
  name: string;
  /** Siglas e nomes alternativos, usados só na pesquisa. */
  aliases: string[];
  categories: string[];
  /** Observação por categoria (só na lista de sugestões, nunca na etiqueta). */
  notes?: Record<string, string>;
}

const EXC = 'Situações excepcionais';

export const CATALOG: CatalogEntry[] = [
  { id: 'bcg', name: 'BCG', aliases: [], categories: ['recem-nascido'] },
  {
    id: 'hepatite-b',
    name: 'Hepatite B',
    aliases: ['HB', 'HepB'],
    categories: ['recem-nascido', 'adolescente', 'adulto', 'gestante', 'idoso'],
  },
  { id: 'pentavalente', name: 'Pentavalente', aliases: ['Penta'], categories: ['crianca'] },
  { id: 'vip', name: 'Poliomielite inativada', aliases: ['VIP', 'Pólio'], categories: ['crianca'] },
  { id: 'rotavirus', name: 'Rotavírus humano', aliases: ['VRH', 'Rota'], categories: ['crianca'] },
  { id: 'vpc10', name: 'Pneumocócica 10-valente', aliases: ['VPC10', 'Pneumo 10'], categories: ['crianca'] },
  {
    id: 'vpc20',
    name: 'Pneumocócica 20-valente',
    aliases: ['VPC20', 'Pneumo 20'],
    categories: ['crianca', 'idoso', 'especiais'],
  },
  { id: 'menc', name: 'Meningocócica C', aliases: ['MenC'], categories: ['crianca'] },
  { id: 'menacwy', name: 'Meningocócica ACWY', aliases: ['MenACWY', 'ACWY'], categories: ['crianca', 'adolescente'] },
  { id: 'influenza', name: 'Influenza', aliases: ['Gripe'], categories: ['crianca', 'adulto', 'gestante', 'idoso'] },
  { id: 'covid-19', name: 'Covid-19', aliases: ['Covid', 'Coronavírus'], categories: ['crianca', 'adulto', 'gestante', 'idoso'] },
  {
    id: 'febre-amarela',
    name: 'Febre amarela',
    aliases: ['FA'],
    categories: ['crianca', 'adolescente', 'adulto', 'gestante', 'idoso'],
    notes: { gestante: EXC, idoso: EXC },
  },
  {
    id: 'scr',
    name: 'Tríplice viral',
    aliases: ['SCR', 'Sarampo, caxumba e rubéola'],
    categories: ['crianca', 'adolescente', 'adulto', 'idoso', 'especiais'],
  },
  { id: 'dtp', name: 'Tríplice bacteriana', aliases: ['DTP'], categories: ['crianca'] },
  { id: 'hepatite-a', name: 'Hepatite A', aliases: ['HA', 'HepA'], categories: ['crianca'] },
  { id: 'varicela', name: 'Varicela', aliases: ['Catapora'], categories: ['crianca', 'idoso', 'especiais'] },
  { id: 'scrv', name: 'Tetraviral', aliases: ['SCRV'], categories: ['crianca'] },
  { id: 'hpv4', name: 'HPV quadrivalente', aliases: ['HPV4', 'HPV'], categories: ['crianca', 'adolescente'] },
  { id: 'dng4', name: 'Dengue tetravalente', aliases: ['DNG4', 'Dengue'], categories: ['adolescente'] },
  { id: 'dt', name: 'Dupla adulto', aliases: ['dT'], categories: ['adolescente', 'adulto', 'gestante', 'idoso'] },
  {
    id: 'dtpa',
    name: 'Tríplice bacteriana acelular do adulto',
    aliases: ['dTpa'],
    categories: ['gestante', 'especiais'],
  },
  {
    id: 'vsr',
    name: 'Vírus sincicial respiratório',
    aliases: ['VSR', 'Vacina contra o vírus sincicial respiratório'],
    categories: ['gestante'],
  },
];
