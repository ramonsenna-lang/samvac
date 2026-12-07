import type { PrintProfile } from '../lib/types';

export function PrintHelp({ profile }: { profile: PrintProfile }) {
  return (
    <details className="print-help">
      <summary>Como configurar a janela de impressão</summary>
      <ul>
        <li>
          <strong>Papel:</strong> {profile.paperName} ({profile.paperWidth.toLocaleString('pt-BR')} ×{' '}
          {profile.paperHeight.toLocaleString('pt-BR')} mm), orientação retrato.
        </li>
        <li>
          <strong>Escala:</strong> 100% ou “Tamanho real”. Não use “Ajustar à página”.
        </li>
        <li>
          <strong>Margens:</strong> “Nenhuma” ou “Padrão” (o SAMVAC já define a página sem margens).
        </li>
        <li>
          <strong>Cabeçalhos e rodapés:</strong> desativados.
        </li>
        <li>
          <strong>Gráficos de fundo:</strong> ative se houver cor de destaque no nome da vacina.
        </li>
        <li>
          <strong>PDF:</strong> escolha “Salvar como PDF” como destino.
        </li>
      </ul>
    </details>
  );
}
