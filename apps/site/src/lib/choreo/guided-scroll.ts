import type Lenis from "lenis";
import { easeInOutCubic } from "../scroll/math";
import type { StageBox } from "./anchors";
import { frameLoop } from "./frame-loop";
import type { StageId } from "./register-stage";
import { buildWaypoints, chatFreeRange, isFreeScroll, nextWaypoint } from "./waypoints";
import { createTouchGuide, inRange } from "./touch-guide";
import { createWheelGuide } from "./wheel-guide";

/** Duração (s) do pulo até a próxima parada. */
const JUMP_SECONDS = 1.2;
const STAGES: StageId[] = ["hero-s2", "chat", "video2"];

/** `?scroll=free` na URL desliga a rolagem guiada (para depurar, ou para quem prefere a rolagem livre). */
export const guidedScrollEnabled = () => new URLSearchParams(location.search).get("scroll") !== "free";

/** As paradas da página agora (lidas do layout só na hora do gesto, nunca a cada quadro), o trecho livre do chat e o trecho da página que o palco do hero ocupa. `null` se algum palco não está na página. */
function waypointsNow(): { points: number[]; chatFree: [number, number]; hero: [number, number] } | null {
  const boxes = {} as Record<StageId, StageBox>;
  for (const id of STAGES) {
    const wrapper = document.querySelector<HTMLElement>(`[data-stage="${id}"]`);
    const sticky = wrapper?.querySelector<HTMLElement>("[data-sticky]");
    if (!wrapper || !sticky) return null;
    boxes[id] = { wrapperTop: wrapper.getBoundingClientRect().top + window.scrollY, wrapperHeight: wrapper.offsetHeight, stickyHeight: sticky.offsetHeight };
  }
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const footer = document.querySelector("footer");
  const points = buildWaypoints(boxes, { footerTop: footer ? footer.getBoundingClientRect().top + window.scrollY : maxScroll, maxScroll });
  const hero = boxes["hero-s2"];
  return { points, chatFree: chatFreeRange(boxes.chat), hero: [hero.wrapperTop, hero.wrapperTop + hero.wrapperHeight] };
}

/** Áreas que têm a própria rolagem (campo de texto, lista): ali a roda é delas. */
const OWN_SCROLL = "textarea, select, [data-lenis-prevent], [data-lenis-prevent-wheel]";

type Virtual = { deltaX: number; deltaY: number; event: WheelEvent | TouchEvent };

/**
 * `virtualScroll` do Lenis para a rolagem guiada: uma girada da roda (ou uma passada no trackpad) pula (animado) para a próxima
 * seção, menos dentro do chat. No celular, um gesto de dedo faz o mesmo, mas só dentro do palco do hero e da seção 2 (que
 * assim tem uma parada só); no resto da página o toque segue livre. Devolve `false` quando consumiu o evento. Teclado e âncoras seguem como sempre.
 */
export function guidedWheel(getLenis: () => Lenis | null) {
  const guide = createWheelGuide();
  const touch = createTouchGuide();
  return ({ deltaX, deltaY, event }: Virtual): boolean => {
    if (event.type === "touchstart") {
      touch.start();
      return true;
    }
    if (event.type === "touchmove") {
      if ((event.target as Element | null)?.closest?.(OWN_SCROLL)) return true;
      const decision = touch.move({ deltaX, deltaY, time: event.timeStamp }, (direction) => {
        const now = waypointsNow();
        if (!now || !inRange(now.hero, window.scrollY)) return null; // fora do hero e da seção 2 o toque é livre
        return nextWaypoint(now.points, window.scrollY, direction);
      });
      if (decision.action === "pass") return true;
      if (event.cancelable) event.preventDefault(); // sem isto a rolagem nativa andaria junto com o pulo
      if (decision.action === "jump") {
        getLenis()?.scrollTo(decision.target, { duration: JUMP_SECONDS, easing: easeInOutCubic, lock: true, force: true });
        frameLoop().wake();
      }
      return false;
    }
    if (event.type !== "wheel") return true;
    const wheel = event as WheelEvent;
    if ((wheel.target as Element | null)?.closest?.(OWN_SCROLL)) return true;
    const decision = guide.handle({ deltaX, deltaY, deltaMode: wheel.deltaMode, ctrlKey: wheel.ctrlKey, time: wheel.timeStamp }, (direction) => {
      const now = waypointsNow();
      if (!now || isFreeScroll(now.chatFree, window.scrollY, direction)) return null; // no chat a rolagem é livre
      return nextWaypoint(now.points, window.scrollY, direction);
    });
    if (decision.action === "pass") return true;
    wheel.preventDefault();
    if (decision.action === "jump") {
      getLenis()?.scrollTo(decision.target, { duration: JUMP_SECONDS, easing: easeInOutCubic, lock: true, force: true });
      frameLoop().wake();
    }
    return false;
  };
}
