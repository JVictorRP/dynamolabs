"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/** Tempo (ms) com o símbolo na tela antes de a cortina subir. */
const HOLD_MS = 1900;
/** Quando o título do hero começa a entrar, depois do início da cortina (ela dura ~850 ms): a entrada acompanha a subida. */
const TITLE_AFTER_CURTAIN_MS = 380;
const CURTAIN_MS = 900;
const SEEN_KEY = "dynamo-intro";

/** Teclas que rolam a página: durante a abertura a rolagem fica travada. */
const SCROLL_KEYS = new Set([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "End", "Home"]);

/**
 * Abertura do site: tela preta com o símbolo da Dynamo se revelando, um brilho passando e a cortina subindo para mostrar
 * o hero (cujo título entra letra a letra, ver `.k-hero` em globals.css). Vai no HTML do servidor, então cobre o primeiro
 * quadro e nada pisca. Só aparece na primeira visita da sessão: depois disso (ou com "reduzir movimento", ou em navegador
 * automatizado, ou com `?intro=off`) o título entra direto, sem cortina.
 */
export function IntroOverlay() {
  const reduced = useReducedMotion();
  const [state, setState] = useState<"in" | "out" | "gone">("in");

  useEffect(() => {
    const html = document.documentElement;
    const seen = (() => {
      try {
        return sessionStorage.getItem(SEEN_KEY) === "1";
      } catch {
        return false;
      }
    })();
    if (reduced || seen || navigator.webdriver || new URLSearchParams(location.search).get("intro") === "off") {
      html.dataset.intro = "done";
      setState("gone");
      return;
    }
    html.dataset.intro = "wait";

    const stop = (e: Event) => e.preventDefault();
    const stopKey = (e: KeyboardEvent) => SCROLL_KEYS.has(e.key) && e.preventDefault();
    window.addEventListener("wheel", stop, { passive: false });
    window.addEventListener("touchmove", stop, { passive: false });
    window.addEventListener("keydown", stopKey);

    const timers = [
      setTimeout(() => setState("out"), HOLD_MS),
      setTimeout(() => {
        html.dataset.intro = "done";
      }, HOLD_MS + TITLE_AFTER_CURTAIN_MS),
      setTimeout(() => {
        try {
          sessionStorage.setItem(SEEN_KEY, "1");
        } catch {
          // sem sessionStorage (modo privado): a abertura aparece de novo na próxima visita, sem problema
        }
        setState("gone");
        window.removeEventListener("wheel", stop);
        window.removeEventListener("touchmove", stop);
        window.removeEventListener("keydown", stopKey);
      }, HOLD_MS + CURTAIN_MS),
    ];
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", stopKey);
      html.dataset.intro = "done"; // desmontou no meio (navegação): nunca deixa o título escondido
    };
  }, [reduced]);

  if (state === "gone") return null;
  return (
    <div aria-hidden="true" data-intro-overlay data-state={state} className="intro">
      <div className="intro__mark">
        <div className="intro__symbol" />
        <div className="intro__bar" />
      </div>
    </div>
  );
}
