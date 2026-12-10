# SAMVAC — Etiquetas de Vacinação

Aplicativo web estático para cadastrar vacinas e lotes, montar folhas de etiquetas adesivas e imprimir (ou salvar em PDF), direto no navegador. O nome homenageia Samara.

- Sem login, sem backend, sem banco remoto, sem chaves de API, sem telemetria e sem IA.
- Cadastro, armazenamento, montagem e impressão acontecem no navegador.
- Feito com React + TypeScript + Vite. Publicação no Netlify.

## Comandos locais

Requer Node.js 20 ou mais recente.

```powershell
npm install
```

```powershell
npm run dev
```

Abre o servidor de desenvolvimento (normalmente em http://localhost:5173).

```powershell
npm run build
```

Gera a versão de produção em `dist/` (verifica os tipos antes).

```powershell
npm run preview
```

Serve a pasta `dist/` localmente para conferir o build (normalmente em http://localhost:4173).

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `public/brand/samvac-logo.png` | Logomarca (já contém o nome SAMVAC). |
| `public/brand/favicon-32.png`, `apple-touch-icon.png`, `icon-512.png` | Ícones derivados do ícone da etiqueta da logomarca. |
| `src/lib/db.ts` | Banco local (IndexedDB) e regras de atualização do esquema. |
| `src/lib/profiles.ts` | Perfil Aquattro 044880 e validação da grade. |
| `src/lib/layout.ts` | Distribuição das cópias nas posições e páginas. |
| `src/lib/backup.ts` | Exportação, validação e importação do backup JSON. |
| `src/lib/fit.ts` | Ajuste do texto ao tamanho da etiqueta. |
| `src/components/` | Telas: entrada, Repositório, Montar folha, Configurações de impressão. |
| `netlify.toml` | Build do Netlify e redirecionamento das rotas para o `index.html`. |

Se a logomarca for removida, a tela de entrada mostra o título tipográfico “SAMVAC” no lugar. Para trocar a imagem, substitua `public/brand/samvac-logo.png` (PNG com fundo transparente) e gere de novo os ícones a partir do ícone da etiqueta.

## Rotas

| Endereço | Tela |
| --- | --- |
| `/` | Tela de entrada com o botão “Acessar etiquetas”. |
| `/repositorio` | Repositório de vacinas e lotes. |
| `/montar` | Montar folha, prévia e impressão. |
| `/configuracoes` | Configurações de impressão, unidade padrão e backup. |

O `netlify.toml` redireciona qualquer endereço para o `index.html` (status 200), então as rotas abrem pelo endereço direto ou após recarregar a página.

## Armazenamento dos dados

- Tudo fica no **IndexedDB do navegador**, no banco `samvac`: etiquetas (`labels`), perfis de impressão (`printProfiles`), preferências como a unidade padrão (`settings`) e cadastros auxiliares (`options`, desde a versão 2 do banco).
- Os dados ficam **somente naquele navegador, naquele computador e naquele endereço do site**. Outro navegador, outro computador ou outro endereço (por exemplo, `localhost` e o site do Netlify) têm repositórios separados.
- Os registros continuam ao recarregar a página, fechar e reabrir o navegador ou publicar uma nova versão no mesmo endereço.
- O aplicativo pede ao navegador armazenamento persistente, para reduzir o risco de limpeza automática.
- **Limpar os dados de navegação do site apaga o repositório.** Por isso, exporte backups com frequência.
- A montagem da folha em andamento fica na sessão da aba (`sessionStorage`) e não altera o cadastro.

### Atualizações do banco local

O esquema tem versão (`DB_VERSION` em `src/lib/db.ts`). Uma mudança futura deve aumentar a versão e acrescentar um bloco `if (oldVersion < N) { ... }` em `upgrade`, sem apagar stores nem registros existentes.

### Cadastros auxiliares

Em **Configurações → Cadastros auxiliares** ficam três abas independentes: **Vacinas**, **Laboratórios** e **Unidades de saúde**.

- Na atualização para a versão 2 do banco (ou numa instalação nova), as listas são preenchidas uma vez com os nomes já usados nas etiquetas salvas, com `UBS 1 - Guará` e com a unidade padrão configurada.
- No formulário **Nova etiqueta**, os campos Nome da vacina, Laboratório e Unidade de saúde são caixas de seleção pesquisáveis com digitação livre. Um valor novo vale só para aquela etiqueta, a menos que se clique em **Salvar no catálogo** (vacinas) ou **Salvar para próximos cadastros** (laboratórios e unidades). Esse valor pode ser corrigido depois em **Editar etiqueta**, no Repositório.
- Ao escolher uma vacina, os laboratórios já usados com ela aparecem primeiro. Selecionar uma vacina preenche só o nome.
- Opções que diferem só por maiúsculas, acentos ou espaços não são duplicadas. A grafia escolhida é a que vai para a impressão.
- **Editar** mantém o identificador da opção e atualiza o nome na pesquisa. Se já houver uma opção com o mesmo nome, ela é mostrada e a duplicata é bloqueada. Para vacinas, também é possível ajustar siglas e categorias.
- **Excluir** (opções criadas pela usuária) pede confirmação com o nome. A opção excluída não volta ao recarregar e não é recriada a partir de etiquetas antigas nem de backups importados. Salvar de novo o mesmo nome desfaz a exclusão.
- Se a unidade excluída for a unidade padrão, a preferência é limpa e outra pode ser escolhida em **Unidade padrão**.
- **Desativar** tira a opção das sugestões, mas a mantém guardada (pode ser reativada). As vacinas do catálogo inicial podem ser editadas e desativadas, mas não excluídas.
- Editar, desativar ou excluir uma opção muda só as sugestões para os próximos cadastros. As etiquetas salvas mantêm o texto gravado.

### Catálogo inicial de vacinas

Referência: [Calendário Nacional de Vacinação 2026 — Ministério da Saúde](https://www.gov.br/saude/pt-br/vacinacao/calendario). O catálogo fica em `src/lib/catalog.ts`.

- São 22 vacinas, cada uma com identificador estável, nome exibido (o texto que sai na etiqueta), siglas ou nomes alternativos para a pesquisa e uma ou mais categorias.
- Categorias (público): Recém-nascido, Criança, Adolescente e jovem, Adulto, Gestante, Pessoa idosa, Grupos e situações especiais. **Geral / Todas** mostra o catálogo completo, incluindo as vacinas cadastradas sem categoria. Uma vacina aparece em vários filtros sem se repetir em Geral.
- A pesquisa aceita nome, sigla ou nome alternativo, com ou sem acento. Exemplos: “gripe” encontra Influenza, “catapora” encontra Varicela e “VIP” encontra Poliomielite inativada.
- VPC10 e VPC20 são entradas distintas, assim como DTP, dT e dTpa.
- A carga é idempotente: acontece uma vez por versão do catálogo (`CATALOG_VERSION`). Opções adicionadas, editadas ou desativadas pela usuária são preservadas. Uma opção existente é reaproveitada quando o nome coincide, ou quando ela é exatamente a sigla (por exemplo, “dTpa”) e não há dúvida. Em caso de dúvida, as entradas ficam separadas.
- As categorias e observações (como “Situações excepcionais”) servem só para organizar a busca. Não há cálculo de doses, recomendação individual nem bloqueio de cadastro, e nada disso sai na etiqueta.

### Backup

Em **Configurações de impressão → Dados e backup**:

- **Exportar backup** baixa um arquivo `samvac-backup-AAAA-MM-DD-HH-MM.json` com etiquetas, preferências, perfis de impressão e cadastros auxiliares (com o catálogo, siglas, categorias e opções desativadas), no formato `samvac-backup`, versão 3. Backups das versões 1 e 2 continuam sendo aceitos.
- **Importar backup** valida o arquivo inteiro antes de gravar. Se algo estiver inválido, nada é gravado.
  - Registros novos são acrescentados.
  - Duplicatas idênticas são ignoradas.
  - Em conflito (mesmo identificador, conteúdo diferente), o registro existente é preservado e o importado entra como um novo registro.
  - Perfis de impressão existentes mantêm os ajustes atuais.
  - Cadastros auxiliares novos são acrescentados, sem duplicar e sem sobrescrever os existentes. Opções excluídas não voltam. Backups antigos (versão 1), que não têm as listas, têm as sugestões recuperadas dos campos das etiquetas.
  - O resultado da importação aparece na tela.

Cadastros reais e arquivos de backup não devem ir para o Git. O `.gitignore` já exclui `*backup*.json`.

## Etiqueta

Quatro linhas centralizadas, texto preto, fonte sem serifa (Arial ou equivalente):

1. Nome da vacina, em negrito e itálico, com a cor de destaque opcional só atrás do nome.
2. Lote com “L:” em negrito. O lote é guardado como texto (preserva letras, hífens e zeros à esquerda). Se alguém digitar “L:” no campo, o prefixo é retirado para aparecer só uma vez.
3. Laboratório, em negrito.
4. Unidade de saúde, em negrito e itálico (sugestão inicial “UBS 1 - Guará”, alterável por registro e como padrão).

Quando um texto não cabe, a fonte daquela linha é reduzida e a prévia avisa. O lote nunca é cortado.

## Perfil de impressão padrão

**Aquattro 044880 — Carta — 80 etiquetas**

| Item | Valor |
| --- | --- |
| Papel | Carta, retrato, 215,90 × 279,40 mm |
| Etiqueta | 44,45 × 12,70 mm |
| Grade | 4 colunas × 20 linhas = 80 posições |
| Margem superior | 12,70 mm (A calibrar) |
| Margem esquerda | 7,14 mm (A calibrar) |
| Espaçamento entre colunas | 7,94 mm (A calibrar) |
| Espaçamento entre linhas | 0 mm (A calibrar) |
| Deslocamento fino | 0 mm |

Papel, etiqueta e grade vêm da embalagem. Margens e espaçamentos são estimativas pela geometria padrão de 80 etiquetas de 44,45 × 12,70 mm em papel Carta, e precisam ser conferidos na impressora do posto. O app valida se a grade cabe na folha antes de salvar.

## Calibração

1. Em **Configurações de impressão**, clique em **Imprimir teste de alinhamento** e imprima em **papel comum**, com escala 100%.
2. O teste mostra o contorno das 80 posições e uma cruz no centro da primeira, da intermediária e da última etiqueta de cada coluna, com coluna, linha e posição identificadas (só na folha de teste). Use papel comum do mesmo tamanho do perfil.
   **Confira a escala primeiro:** da cruz da linha 1 à cruz da linha 20, na mesma coluna, o certo é 241,30 mm (com espaçamento entre linhas 0). Se der menos, a página está sendo reduzida: confira o papel Carta e a escala 100% no navegador e nas propriedades da impressora.
3. Coloque a folha impressa sobre uma folha adesiva e olhe contra a luz.
4. **Deslocamento uniforme** (o mesmo desvio no início e no fim da folha): ajuste a margem superior ou esquerda, ou o deslocamento fino, pela medida do desvio. Valores positivos movem para a direita e para baixo.
5. **Desvio que cresce ao longo da folha** (certo no início e errado no fim): confira a escala e, só se ela estiver correta, ajuste o espaçamento. Divida o desvio da última linha por 19 (espaçamento entre linhas) ou o da última coluna por 3 (espaçamento entre colunas).
   **Uma só coluna desviada, por igual da primeira à última linha**: use o **Ajuste vertical por coluna** (passos de 0,1 mm; positivo desce, negativo sobe). Ele move o texto e a cruz daquela coluna física em todas as páginas; o contorno continua na posição original. Para a coluna 2, comece testando +0,5 mm. **Zerar ajustes por coluna** volta todas a 0,0 mm. Os ajustes ficam no perfil de papel (`columnOffsetsY`); perfis antigos sem o campo equivalem a 0,0 mm.
6. Clique em **Salvar ajustes**, imprima o teste de novo e repita até alinhar.
7. Marque **Calibração conferida na impressora do posto** e salve. Os avisos “A calibrar” desaparecem.

Cada computador e navegador guarda a sua calibração. Para levar a calibração para outro computador, exporte e importe o backup (perfis já existentes no destino não são substituídos).

## Montagem e impressão

- Misture vacinas e lotes e defina as cópias de cada modelo. O total de etiquetas e de páginas aparece na tela.
- Escolha a primeira posição livre (no campo ou clicando na prévia). O preenchimento segue da esquerda para a direita e de cima para baixo. Começando na posição 5, a primeira linha fica vazia. O que passar da capacidade continua na posição 1 da folha seguinte.
- Retirar um item da folha não altera o cadastro.
- Prévia, teste e impressão usam a mesma geometria em milímetros. A ampliação da prévia afeta só a tela.
- A impressão gera uma página Carta por folha, sem páginas em branco extras, só com o conteúdo das etiquetas e a cor escolhida. Contornos e números aparecem apenas na prévia e no teste.

Na janela de impressão do navegador (**Imprimir ou salvar em PDF**):

- Papel: **Carta**, retrato.
- Escala: **100%** ou **Tamanho real** (nunca “Ajustar à página”).
- Margens: **Nenhuma** ou **Padrão**.
- **Cabeçalhos e rodapés desativados.**
- **Gráficos de fundo ativados** se houver cor de destaque.
- Para PDF, escolha **Salvar como PDF** como destino.

## Publicação no Netlify

1. Envie este repositório para o GitHub (branch `main`).
2. No Netlify, escolha **Add new site → Import an existing project → GitHub** e selecione o repositório.
3. O Netlify lê o `netlify.toml`: comando de build `npm run build`, pasta de publicação `dist`, Node 22. Não é preciso configurar variáveis de ambiente.
4. Clique em **Deploy**. Cada push na `main` publica uma nova versão.
5. Mantenha sempre o **mesmo endereço** do site: os dados ficam ligados ao endereço. Trocar de domínio exige exportar o backup no endereço antigo e importar no novo.

Fluxo sugerido: trabalhar em uma branch, abrir um pull request para revisão e só então integrar à `main`, que dispara a publicação.
