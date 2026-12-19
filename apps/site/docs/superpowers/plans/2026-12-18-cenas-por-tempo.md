# Cenas com entrada por tempo (fase 1: palco do hero) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** No palco do hero, cada seção (hero, clientes, fluxo) aparece inteira e de uma vez, por tempo, em vez de peça a peça pela rolagem.

**Architecture:** `sceneAt(p, anterior)` (função pura, com histerese) diz qual das três cenas está ativa. `HeroStage` grava a cena em `data-scene` no quadro; cada peça marca a que cena pertence (`data-scene-item`) e o CSS faz a transição por tempo. O vídeo e os véus continuam em função do progresso.

**Tech Stack:** Next.js 16 (export estático), React 19, Tailwind 4, CSS puro para as transições, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-cenas-por-tempo-design.md`

## Global Constraints

- Site em `~/dev/dynamolabs/apps/site`; AGENTS.md avisa que o Next é uma versão nova (não usar APIs de memória).
- Texto sempre plano: nada de 3D, perspectiva, extrusão ou sombra em degraus nos títulos.
- Copy aprovada em PT/EN/ES não muda neste plano.
- Entrada de cena: ~0,9 s no total (transição de 0,7 s, atraso `250ms + --n × 80ms`); saída: 0,35 s, sem atraso.
- Palco do hero: `HERO_PIN_VH` 560 → 320.
- Limiares: clientes entra em 0,22 (sai ao voltar a 0,18); fluxo entra em 0,66 (sai ao voltar a 0,62). Paradas guiadas: 0, 0,52, 0,84.
- `prefers-reduced-motion` e sem JavaScript continuam com as versões estáticas (`HeroStatic`, `LogosStatic`, `Section2Static`).
- Sem commits a menos que o João peça.

## Review Focus

- Recarregar a página já no meio (rolagem restaurada em p = 0,9): a cena tem que virar `flow` direto, pulando `clients` (teste de `sceneAt`).
- Rolar para a frente e para trás em cima de um limiar: sem piscar (histerese, teste de `sceneAt`).
- Salto de uma cena para outra em um único passo (pulo guiado 0 → 0,52 → 0,84 e de volta): sem cena intermediária errada (teste).
- Título do fluxo não pode "pular" para o estado escondido enquanto o resto ainda desvanece (CSS: reset atrasado em 0,4 s; conferir na captura).
- Véus e menu casam com os limiares novos (teste de ordem das janelas em `client-logos.test.ts`).

---

### Task 1: Limiares e `sceneAt`

**Files:**
- Modify: `src/lib/choreo/hero-timeline.ts`, `src/lib/choreo/scrims.ts`, `src/lib/choreo/header-state.ts`
- Create: `src/lib/choreo/scenes.ts`
- Test: `tests/scenes.test.ts` (novo); ajustar `tests/client-logos.test.ts`, `tests/scrims.test.ts`, `tests/header-state.test.ts`

**Interfaces:**
- Produces: `type HeroScene = "hero" | "clients" | "flow"`; `HERO_SCENES = { clients: { enter: 0.22, leave: 0.18 }, flow: { enter: 0.66, leave: 0.62 } }` em `hero-timeline.ts`; `sceneAt(p: number, previous: HeroScene): HeroScene` em `scenes.ts`; `HERO_PIN_VH = 320`.
- `HERO_TIMELINE` perde `s2Eyebrow` e `s2Body` (não há mais janelas de texto) e passa a ter só janelas de véu e respiro: `heroOut [0.16, 0.26]`, `logosIn [0.18, 0.28]`, `logosOut [0.58, 0.68]`, `s2Title [0.64, 0.72]` (janela do véu do fluxo; o nome fica porque `scrims.ts` e o teste a usam), `breather [0.94, 1]`.

- [ ] **Step 1: Escrever `tests/scenes.test.ts`.** Casos: `sceneAt(0, "hero")` = hero; `sceneAt(0.21, "hero")` = hero e `sceneAt(0.21, "clients")` = clients (histerese, entre 0,18 e 0,22 vale a anterior); `sceneAt(0.3, "hero")` = clients; `sceneAt(0.17, "clients")` = hero; `sceneAt(0.64, "clients")` = clients e `sceneAt(0.64, "flow")` = flow; `sceneAt(0.7, "clients")` = flow; `sceneAt(0.6, "flow")` = clients; **pulo de duas cenas**: `sceneAt(0.9, "hero")` = flow e `sceneAt(0.05, "flow")` = hero; `sceneAt(1, "flow")` = flow.
- [ ] **Step 2: Rodar `npx vitest run tests/scenes.test.ts`.** Esperado: falha (módulo não existe).
- [ ] **Step 3: Implementar `sceneAt` em `src/lib/choreo/scenes.ts`** e as constantes novas em `hero-timeline.ts`. Algoritmo: índice da cena anterior; avançar enquanto `p >= enter` da próxima; depois recuar enquanto `p < leave` da atual. Remover `s2Eyebrow`/`s2Body` e atualizar `HERO_PIN_VH`.
- [ ] **Step 4: Ajustar quem usava as janelas removidas:** `header-state.ts` passa o fim do indicador de `T.s2Body[1]` para `HERO_SCENES.flow.enter`; `scrims.ts` mantém as funções (já leem `T`). Atualizar `tests/header-state.test.ts` (indicador = `(p - heroOut[1]) / (flow.enter - heroOut[1])`), `tests/scrims.test.ts` (`logosScrim(0.1)` = 0 em vez de `0.2`) e o `describe("HERO_TIMELINE")` de `tests/client-logos.test.ts`: `heroOut[1] ≤ logosIn[1]`, `logosIn[0] ≤ clients.enter ≤ logosIn[1]`, `logosOut[0] ≤ flow.enter ≤ logosOut[1]`, `flow.enter < breather[0]`.
- [ ] **Step 5: Rodar `npx tsc --noEmit` e `npx vitest run`.** Esperado: tudo passa (os testes de `waypoints.test.ts` que citam `s2Body` falham aqui e se resolvem na Task 4; se `tsc` reclamar de `s2Body` em `HeroStage`/`FlowDiagram`, é esperado até as Tasks 2 e 3, então só confira os testes desta task isoladamente: `npx vitest run tests/scenes.test.ts tests/header-state.test.ts tests/scrims.test.ts tests/client-logos.test.ts`).

### Task 2: Primitivas de cena em CSS + cena do hero e dos clientes

**Files:**
- Modify: `src/styles/globals.css`, `src/components/HeroStage.tsx`
- Test: `tests/scene-css.test.ts` (novo, lê `globals.css`)

**Interfaces:**
- Consumes: `sceneAt`, `HeroScene` (Task 1).
- Produces: classe `.scene-item` + atributo `data-scene-item="hero|clients|flow"` (lista separada por espaço) + variável `--n` (ordem na coreografia); `data-scene` no quadro do palco; `.k-scene` (título por tempo, usado na Task 3).

- [ ] **Step 1: Escrever `tests/scene-css.test.ts`:** `globals.css` contém `.scene-item`, os três seletores `[data-scene="hero"] .scene-item[data-scene-item~="hero"]` (e `clients`, `flow`), `transition-delay` ou atraso com `var(--n`, e a regra de saída com `0.35s`. Esperado antes: falha.
- [ ] **Step 2: CSS.** Estado padrão `.scene-item { opacity: 0; transform: translateY(24px); transition: opacity 0.35s ease, transform 0.35s ease; }`; estado ativo `[data-scene="X"] .scene-item[data-scene-item~="X"] { opacity: 1; transform: none; transition: opacity 0.7s ease calc(250ms + var(--n, 0) * 80ms), transform 0.7s cubic-bezier(0.16, 1, 0.3, 1) calc(250ms + var(--n, 0) * 80ms); }` para as três cenas. Peças fora da cena ativa também ficam `pointer-events: none`.
- [ ] **Step 3: `HeroStage`.** Estado `scene` (inicia `"hero"`, para o primeiro quadro sair no HTML do servidor) + `sceneRef`; em `onProgress`, `const next = sceneAt(p, sceneRef.current)` e `setScene` só quando muda; `data-scene={scene}` no `div` raiz do palco. Aplicar `scene-item` + `data-scene-item` + `--n` às peças: hero (`--n` 0 = bloco sobrancelha/pensamento, 1 = título, 2 = deco, 3 = cue) e clientes (faixa de logos, `data-scene-item="clients flow"`, `--n` 0). Remover desses elementos `HERO_OPACITY`, `HERO_RISE`, `CUE_OPACITY`, `LOGOS_OPACITY`, `LOGOS_RISE`. A faixa mantém o fade do respiro final em um `div` interno com `opacity: 1 - BREATHER`.
- [ ] **Step 4: Verificar.** `npx tsc --noEmit` (restam só os erros de `s2Body`/`s2Eyebrow` da Task 3), `npx vitest run tests/scene-css.test.ts`.

### Task 3: Cena do fluxo (sobrancelha, título, etapas, legenda)

**Files:**
- Modify: `src/components/HeroStage.tsx`, `src/components/FlowDiagram.tsx`, `src/components/KineticTitle.tsx` (só se precisar de classe), `src/styles/globals.css`
- Test: estender `tests/scene-css.test.ts`

**Interfaces:**
- Consumes: `.scene-item`, `data-scene-item="flow"`, `--n` (Task 2).
- Produces: `.k-scene` em `globals.css`; `FlowDiagram` sem dependência de `HERO_TIMELINE`.

- [ ] **Step 1: Estender `tests/scene-css.test.ts`:** `globals.css` contém `.k-scene .k-char`, `[data-scene="flow"] .k-scene .k-char` e `k-park`; não contém mais `.k-scroll`.
- [ ] **Step 2: CSS do título por tempo.** Base `.k-scene .k-char { animation: k-park 0.01s 0.4s both; }` com `@keyframes k-park { from { transform: none; font-variation-settings: "wdth" 100 } to { transform: translateY(118%); font-variation-settings: "wdth" 62 } }` (o título só "esconde as letras" 0,4 s depois de o resto começar a sumir, para não piscar). Com a cena ativa: `[data-scene="flow"] .k-scene .k-char` usa `k-rise 0.7s` e `k-stretch 0.9s`, com os mesmos atrasos do `.k-hero` mais 250 ms. Apagar `.k-scroll` e o `--kp`.
- [ ] **Step 3: `HeroStage`/`FlowDiagram`.** O título do fluxo troca `className="k-scroll"` por `"k-scene"` e o contêiner dele vira `scene-item` (`flow`, `--n` 1); a sobrancelha vira `scene-item` (`--n` 0) e perde `S2_EYEBROW_OPACITY`; as três etapas do `FlowDiagram` viram `scene-item` (`--n` 2, 3, 4) e a legenda `scene-item` (`--n` 5), sem as opacidades calculadas e sem importar `HERO_TIMELINE`.
- [ ] **Step 4: Verificar.** `npx tsc --noEmit` limpo, `npx vitest run` verde.

### Task 4: Paradas, comprimento do palco, e2e e conferência no navegador

**Files:**
- Modify: `src/lib/choreo/waypoints.ts`, `tests/waypoints.test.ts`, `e2e/hero-s2.spec.ts`, `e2e/guided-scroll.spec.ts`

**Interfaces:**
- Consumes: `HERO_SCENES`, `HERO_PIN_VH` (Task 1).
- Produces: `WAYPOINT_PROGRESS["hero-s2"] = [0, 0.52, 0.84]`.

- [ ] **Step 1: Atualizar `tests/waypoints.test.ts`** (a parada de clientes entre `clients.enter` e `flow.enter`; a do fluxo ≥ `flow.enter + 0.1` e < `breather[0]`; os valores absolutos usam o novo curso do palco) e rodar: falha antes da mudança.
- [ ] **Step 2: Mudar `WAYPOINT_PROGRESS` e o comentário dele** em `waypoints.ts`.
- [ ] **Step 3: Atualizar os e2e** (não rodam aqui, Playwright não está instalado): em `e2e/hero-s2.spec.ts`, em cada parada checar que as peças da cena têm `opacity` 1 e as das outras cenas 0 (`[data-scene-item]`); em `e2e/guided-scroll.spec.ts`, as paradas 0,52 e 0,84.
- [ ] **Step 4: Rodar tudo:** `npx tsc --noEmit && npx vitest run` (tudo verde) e `pnpm build` (exit 0).
- [ ] **Step 5: Conferir no navegador** com o script `cdp2.mjs` do scratchpad (Chrome headless, `http://localhost:4173/?intro=off&scroll=free`): capturas em p = 0, 0,52, 0,84 (cena completa, sem peça faltando) e logo após cruzar 0,66 (peças entrando em sequência, sem sobreposição legível com a cena anterior); ver também 390×844. Reportar o que não deu para conferir.
