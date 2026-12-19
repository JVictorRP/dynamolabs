import type { CSSProperties } from "react";

/**
 * Título para animação cinética: cada linha é uma máscara e cada letra uma caixa própria (`--i` = posição da letra), que o
 * CSS (`.k-hero` por tempo, `.k-scroll` por scroll, em globals.css) faz subir de baixo da máscara, esticando da largura
 * estreita da fonte variável (eixo wdth) até a normal. A palavra-chave vai em
 * âmbar e chega um pouco depois. Sem estado nem JavaScript: renderiza no servidor e é puro CSS depois disso.
 * É decorativo (aria-hidden): o título de verdade fica num `<h1>`/`<h2>` sr-only ao lado.
 */
export function KineticTitle({ text, keyword, className = "", style, lastLineScale = 1 }: { text: string; keyword: string; className?: string; style?: CSSProperties; lastLineScale?: number }) {
  let index = 0;
  const lines = text.split("\n");
  return (
    <span aria-hidden="true" className={`block ${className}`} style={style}>
      {lines.map((line, l) => (
        // A última linha pode ter corpo maior (`lastLineScale`); o tracking é refeito em em porque o herdado já vem em px.
        <span key={l} className="k-line" style={l === lines.length - 1 && lastLineScale !== 1 ? { fontSize: `${lastLineScale}em`, letterSpacing: "-0.04em" } : undefined}>
          {line.split(" ").map((word, w, words) => {
            const isKeyword = word === keyword;
            return (
              <span key={w}>
                <span className="k-word">
                  {[...word].map((char, c) => (
                    <span key={c} className={`k-char ${isKeyword ? "text-amber" : ""}`} style={{ "--i": index++, ...(isKeyword ? { "--k-extra": "120ms" } : {}) } as CSSProperties}>
                      {char}
                    </span>
                  ))}
                </span>
                {w < words.length - 1 ? " " : ""}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}
