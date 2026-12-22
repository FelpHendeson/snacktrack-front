<!-- BEGIN:nextjs-agent-rules -->

# Next.js: always read docs before coding

Before any Next.js work, find and read the relevant doc in `node_modules/next/dist/docs/`. Your training data may be outdated; the installed docs are the source of truth for this project version.

<!-- END:nextjs-agent-rules -->

# SnackTrack Front Agent Instructions

Leia tambem `GUARDRAILS.md` antes de alterar codigo neste projeto.

## Comandos

- Verificacao completa: `npm run check`
- Lint: `npm run lint`
- Build: `npm run build`
- Auditoria de runtime: `npm run audit:prod`

## Regras Rapidas

- Server Components por padrao; `"use client"` somente para interatividade, hooks ou APIs do browser.
- Nao exponha segredos em `NEXT_PUBLIC_*`.
- Preserve a identidade visual em `public/brand`.
- Mantenha headers de seguranca em `next.config.mjs`.
- Nao reverta mudancas de outras pessoas/agentes.
