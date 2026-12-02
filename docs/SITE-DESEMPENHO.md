# Site: desempenho em aparelhos modestos

O site é pesado por natureza (dois vídeos controlados pela rolagem, desenhados em WebGL com títulos 3D). Este documento diz como ele se protege em celulares e computadores fracos, e como medir.

## Como funciona

**Laço único de quadros** (`src/lib/choreo/frame-loop.ts`). Antes, cada palco e o scroll suave tinham o próprio `requestAnimationFrame` e liam o layout depois de o anterior gravar variáveis CSS, o que obrigava o navegador a refazer estilo e layout no meio do quadro (~22% da thread principal). Agora cada quadro tem fases: rolagem → todos **leem** → todos **gravam** → desenho do canvas, tudo no mesmo quadro. Quando nada se move o laço **dorme** (zero `requestAnimationFrame` pendente) e acorda com rolagem, roda, toque, tecla ou resize.

**Memória**. Cada palco só mantém frames decodificados enquanto está a até 1,5 tela de distância (`StageShell` → `setActive`). Um frame desktop decodificado pesa ~8 MB; antes os dois vídeos seguravam ~330 MB ao mesmo tempo. A janela de frames também é maior à frente de quem rola (2 adiante : 1 atrás).

**Rede**. O manifest e a fonte do título 3D começam a baixar no HTML (`preload`), os frames da posição inicial começam antes de o Three.js terminar de baixar, e o primeiro frame não é mais pedido duas vezes. Os logos em PNG foram redimensionados (símbolo claro: 84 KB → 14 KB; originais em `apps/site/design/brand/`). O nginx comprime também fontes TTF/OTF.

**Decoração que anima para sempre** (a linha de "pensamento" do hero) é desmontada quando o hero sai de cena.

## Rolagem guiada pela roda do mouse (`src/lib/choreo/guided-scroll.ts`)

Um clique da roda do mouse pula, animado (1,2 s), para a próxima parada: topo → seção 2 → chat (abertura) → chat (conversa completa) → vídeo final → rodapé, e o inverso para cima. Duas roladas rápidas contam como um gesto só. A conta é por **gesto**, não por pixels, porque o tamanho de um clique muda de sistema para sistema.

- Fica livre (rolagem de sempre): trackpad, toque, teclado (setas, Espaço, Page Down, Home/End), âncoras do menu, campos de texto, "reduzir movimento" e o modo `lite` (que não carrega o Lenis).
- `?scroll=free` na URL desliga a rolagem guiada.
- Ajustes em um só lugar: as paradas em `WAYPOINT_PROGRESS` (`waypoints.ts`), o tamanho de um gesto em `createWheelGuide` (`wheel-guide.ts`: 140 ms de pausa, 8 px mínimos) e a duração em `JUMP_SECONDS` (`guided-scroll.ts`).
- A parada de cada seção é o ponto em que ela está inteira na tela: seção 2 em 0,72 do palco do hero, chat em 0,16 (abertura) e 0,90 (conversa completa) e vídeo final com o botão de contato (0,92).

## Níveis de qualidade (`src/lib/perf`)

| | `full` | `lite` |
|---|---|---|
| Frames | pela tela (desktop 1920 px / mobile 960 px) | sempre o conjunto pequeno (960 px) |
| Pixels do canvas (DPR máx.) | 2 desktop · 1,5 mobile | 1,25 |
| Antialias (MSAA) | sim | não |
| Janela de frames decodificados | 20 | 10 |
| Rolagem | suave (Lenis) | nativa do navegador |
| Desfoque de fundo (menu, pontos do chat) | sim | não (barras ficam 92% opacas) |
| Linha de pensamento decorativa | sim | não (nem baixa a biblioteca) |

Quando vira `lite`:
1. **Antes de desenhar**, por sinais do aparelho: economia de dados ligada, rede 2G/3G, memória ≤ 2 GB ou ≤ 2 núcleos.
2. **Medindo**: se a mediana de 45 quadros de rolagem passar de 26 ms (menos de ~38 fps) depois do aquecimento, rebaixa sozinho, com o palco já aberto (troca para os frames pequenos e reduz os pixels). Nunca volta para `full` sozinho.
3. `?perf=lite` ou `?perf=full` na URL mandam sobre tudo (para testar). Navegador automatizado (`navigator.webdriver`) fica em `full`.

O estado fica em `<html data-perf="full|lite">`.

## Como medir

Teste em Chrome com a CPU limitada (DevTools → Performance → CPU 4–6x slowdown) e a rede em "Fast 4G"/"3G". Compare `/` com `/?perf=lite`. Medições de tempo de relógio oscilam muito com a máquina ocupada: repita várias vezes alternando versões e olhe a distribuição, não uma rodada.

Orçamentos que os e2e conferem (`e2e/perf.spec.ts`): JS inicial < 200 KB gzip, CLS ≤ 0,01, LCP < 2,5 s em 3G rápido com CPU 4x.

## Limites do que foi verificado

Tudo foi medido num Mac com GPU Apple, simulando CPU lenta. O ganho de GPU do modo `lite` (menos pixels, sem MSAA, frames menores) não pode ser medido nessa máquina: ele vale pelo raciocínio (menos fill-rate e menos bytes enviados à GPU por quadro) e pela medição automática, que decide no aparelho real. Se aparecer um aparelho que ainda trava, abra com `?perf=lite` para ver se resolve e ajuste `QUALITY` em `src/lib/perf/level.ts`.
