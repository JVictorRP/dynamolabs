// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Tracking } from "../src/components/Tracking";

type W = Window & { dataLayer?: unknown[] };
const events = () => ((window as W).dataLayer ?? []) as Record<string, unknown>[];

beforeEach(() => {
  (window as W).dataLayer = [];
  document.documentElement.lang = "pt-BR";
});
afterEach(cleanup);

describe("Tracking (click delegation)", () => {
  it("pushes the right event, with its section, for each kind of link", () => {
    const { getByText } = render(
      <>
        <Tracking />
        <header>
          <a href="#contato" data-cta-id="header_contact" onClick={(e) => e.preventDefault()}>
            Fale conosco
          </a>
        </header>
        <div data-language-switcher>
          <a href="/en" onClick={(e) => e.preventDefault()}>
            English
          </a>
        </div>
        <section data-stage="video2">
          <a href="https://wa.me/5527936185998" onClick={(e) => e.preventDefault()}>
            zap palco
          </a>
        </section>
        <footer>
          <a href="mailto:oi@dynamo.business">email</a>
          <a href="https://instagram.com/dynamo" onClick={(e) => e.preventDefault()}>
            insta
          </a>
          <a href="/privacidade" onClick={(e) => e.preventDefault()}>
            privacidade
          </a>
          <span>
            <a href="https://wa.me/5527936185998" onClick={(e) => e.preventDefault()}>
              <b>zap rodapé</b>
            </a>
          </span>
        </footer>
      </>,
    );

    fireEvent.click(getByText("Fale conosco"));
    fireEvent.click(getByText("English"));
    fireEvent.click(getByText("zap palco"));
    fireEvent.click(getByText("email"));
    fireEvent.click(getByText("insta"));
    fireEvent.click(getByText("privacidade")); // não rastreado
    fireEvent.click(getByText("zap rodapé")); // clique no <b> dentro do <a>

    expect(events().map((e) => [e.event, e.section ?? e.destination ?? e.network])).toEqual([
      ["cta_click", "header"],
      ["language_change", "/en"],
      ["whatsapp_click", "video2"],
      ["email_click", "footer"],
      ["social_click", "footer"],
      ["whatsapp_click", "footer"],
    ]);
    expect(events()[0]).toMatchObject({ cta_id: "header_contact", destination: "#contato", lang: "pt", page_type: "home" });
  });

  it("sends scroll_depth once per threshold (50 and 90), no matter how many scroll events", () => {
    Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: 2000 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 1000 });
    render(<Tracking />);

    const scrollTo = (y: number) => {
      Object.defineProperty(window, "scrollY", { configurable: true, value: y });
      fireEvent.scroll(window);
    };
    scrollTo(200); // 20%
    expect(events()).toHaveLength(0);
    scrollTo(500); // 50%
    scrollTo(600);
    scrollTo(950); // 95%
    scrollTo(1000);
    expect(events().map((e) => [e.event, e.percent])).toEqual([
      ["scroll_depth", 50],
      ["scroll_depth", 90],
    ]);
  });

  it("stops listening after unmount", () => {
    const { unmount } = render(
      <>
        <Tracking />
        <a href="https://wa.me/55" onClick={(e) => e.preventDefault()}>
          zap
        </a>
      </>,
    );
    unmount();
    const a = document.createElement("a");
    a.href = "https://wa.me/55";
    document.body.append(a);
    fireEvent.click(a);
    expect(events()).toHaveLength(0);
  });
});
