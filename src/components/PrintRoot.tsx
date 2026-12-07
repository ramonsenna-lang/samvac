import type { PrintProfile } from '../lib/types';
import type { Sheet } from '../lib/layout';
import { SheetPage } from './SheetPage';

export type PrintJob = { kind: 'sheets' } | { kind: 'test' };

/**
 * Conteúdo enviado à impressora. Fica oculto na tela; em @media print, só ele aparece.
 * Uma página do tamanho do papel por folha, sem margens do navegador.
 */
export function PrintRoot({ job, profile, sheets }: { job: PrintJob | null; profile: PrintProfile; sheets: Sheet[] }) {
  const pageCss = `@page { size: ${profile.paperWidth}mm ${profile.paperHeight}mm; margin: 0; }`;
  return (
    <div className="print-root" aria-hidden="true">
      <style>{pageCss}</style>
      {job?.kind === 'test' && <SheetPage profile={profile} labels={[]} mode="test" />}
      {job?.kind === 'sheets' &&
        sheets.map((s, i) => <SheetPage key={i} profile={profile} labels={s.labels} mode="print" />)}
    </div>
  );
}
