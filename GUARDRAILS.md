# SnackTrack Front Guardrails

Este projeto e a interface operacional do SnackTrack. Como o front comecou quase do zero, estes guardrails definem o padrao inicial para Next.js, seguranca, UI e manutencao com IA.

## Next.js E Estrutura

- Use App Router em `src/app`.
- Leia a documentacao versionada em `node_modules/next/dist/docs/` antes de usar APIs novas ou alterar arquitetura.
- Server Components sao o padrao. Use `"use client"` apenas quando precisar de estado, eventos, hooks ou APIs do navegador.
- Mantenha componentes interativos pequenos. Evite transformar uma pagina inteira em Client Component quando apenas uma parte precisa de interatividade.
- Centralize chamadas HTTP em uma camada reutilizavel quando o front crescer; hoje `apiRequest` em `src/app/page.js` e o ponto de partida.
- Use `next/image` para imagens do produto e da marca. Logos ficam em `public/brand`.

## Ambiente E Dados

- Nunca coloque segredo no bundle do navegador.
- Variaveis `NEXT_PUBLIC_*` ficam expostas ao cliente e sao congeladas no build. Use apenas para valores publicos, como URL base da API.
- Tokens em `localStorage` sao aceitaveis apenas para este MVP local. Para producao, migrar auth para cookie `HttpOnly`, `Secure` e `SameSite` ou BFF.
- Nao renderize HTML vindo da API com `dangerouslySetInnerHTML` sem sanitizacao explicita.
- Toda resposta de API usada para estado visual deve ter tratamento de loading, erro e sucesso.

## UI E Identidade

- A primeira tela deve ser experiencia real de uso, nao landing page.
- Preserve a identidade SnackTrack: vermelho, dourado/amarelo, branco quente, foco em caixa/controle financeiro simples.
- Use as logos reais em `public/brand/snacktrack-logo-stacked.png` e `public/brand/snacktrack-logo-horizontal.png`.
- Interfaces operacionais devem ser densas, claras e escaneaveis. Evite hero gigante, cards decorativos demais e texto explicando obviedades.
- Garanta layout responsivo sem textos sobrepostos. Botoes, inputs e paineis devem manter dimensoes estaveis.
- Use `alt`, labels, estados de foco e botoes com `type` adequado.

## Seguranca E Headers

- Mantenha `poweredByHeader: false` no `next.config.mjs`.
- Mantenha headers globais basicos: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` e CSP minima.
- Ao adicionar terceiros, revise CSP, privacidade, scripts carregados e impacto no bundle.
- Nao adicione dependencia visual grande para resolver um componente simples.

## Qualidade

- Antes de finalizar mudancas de codigo, rode `npm run check`.
- Use `npm run lint` para problemas rapidos e `npm run build` para validar Next.
- Depois de atualizar dependencia critica, rode `npm audit --omit=dev`.
- Bugs em fluxo de login, workspace ou caixa devem ganhar teste quando a base de testes do front for criada.

## Guardrails Para Vibecoding

- Leia o arquivo que vai editar e seus vizinhos antes de criar um padrao novo.
- Prefira diffs pequenos e reversiveis.
- Nao reescreva UI inteira para um ajuste local.
- Nao reverta mudancas de outras pessoas/agentes.
- Quando o agente sugerir uma API de Next, confira a doc local versionada primeiro.

## Definition Of Done

- UI responsiva e sem sobreposicao obvia.
- Fluxos principais ainda funcionando: login/cadastro, workspace, caixa, movimentacao/reforco.
- `npm run check` passando ou motivo documentado.
- Nenhum segredo novo no diff.
