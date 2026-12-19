import { describe, expect, it } from "vitest";
import { getCopy } from "../src/content/copy/index";
import { getLegal } from "../src/content/legal/index";
import { LANGS, pathFor, type Lang } from "../src/lib/i18n/config";

/** Estrutura de um valor: objetos viram {chave: estrutura}, listas viram [estrutura do primeiro, tamanho], folhas viram o tipo. */
function shape(value: unknown): unknown {
  if (Array.isArray(value)) return { list: value.map(shape) };
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
  return typeof value;
}

function leaves(value: unknown, path = ""): [string, unknown][] {
  if (Array.isArray(value)) return value.flatMap((v, i) => leaves(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  return [[path, value]];
}

const others = LANGS.filter((l) => l !== "pt");

describe("copy has the same shape in every language", () => {
  for (const lang of others) {
    it(`${lang} mirrors pt (same keys, same list sizes, same types)`, () => {
      expect(shape(getCopy(lang))).toEqual(shape(getCopy("pt")));
    });
  }

  for (const lang of LANGS) {
    it(`${lang}: no empty text`, () => {
      for (const [path, value] of leaves(getCopy(lang))) {
        if (typeof value === "string") expect(value.trim(), path).not.toBe("");
      }
    });

    it(`${lang}: chat messages and cards keep the pt timing and speakers`, () => {
      const pt = getCopy("pt").chat;
      const copy = getCopy(lang).chat;
      expect(copy.messages.map((m) => [m.from, m.at])).toEqual(pt.messages.map((m) => [m.from, m.at]));
      expect(copy.cards.map((c) => c.at)).toEqual(pt.cards.map((c) => c.at));
    });

    it(`${lang}: each keyword is a whole word of its own title`, () => {
      const c = getCopy(lang);
      for (const key of ["hero", "s2", "video2"] as const) {
        const words = c[key].title.split(/\s+/);
        expect(words, `${key} title "${c[key].title}"`).toContain(c[key].keyword);
      }
    });

    it(`${lang}: titles keep the pt line count`, () => {
      const lines = (s: string) => s.split("\n").length;
      const c = getCopy(lang);
      expect([lines(c.hero.title), lines(c.s2.title), lines(c.chat.title), lines(c.video2.title)]).toEqual([2, 3, 4, 3]);
    });

    it(`${lang}: footer legal links point at the legal pages of this language`, () => {
      const hrefs = getCopy(lang).footer.legal.map((l) => l.href);
      expect(hrefs).toEqual([pathFor(lang, "privacy"), pathFor(lang, "terms")]);
    });

    it(`${lang}: in-page anchors are the same in every language`, () => {
      const c = getCopy(lang);
      expect(c.nav.links.map((l) => l.href)).toEqual(["#servicos", "#clientes"]);
      expect(c.nav.cta.href).toBe("#contato");
      expect(c.footer.nav.map((l) => l.href)).toEqual(["#servicos", "#clientes", "#top"]);
    });
  }

  it("pins the titles decided in the plan", () => {
    const pinned: Record<Exclude<Lang, "pt">, Record<string, string>> = {
      en: { hero: "MARKETING WITH\nAI THAT SELLS", s2: "AI DOES\nTHE HEAVY\nLIFTING", chat: "CLIENTS\nCOMING IN,\nYOU'RE IN\nTOTAL CONTROL", video2: "YOUR NEXT\nCLIENT HAS\nARRIVED" },
      es: { hero: "MARKETING CON\nIA QUE VENDE", s2: "LA IA HACE\nEL TRABAJO\nPESADO", chat: "CLIENTES\nLLEGANDO,\nTÚ EN\nCONTROL TOTAL", video2: "TU PRÓXIMO\nCLIENTE YA\nLLEGÓ" },
    };
    for (const lang of others) {
      const c = getCopy(lang);
      expect([c.hero.title, c.s2.title, c.chat.title, c.video2.title]).toEqual([pinned[lang].hero, pinned[lang].s2, pinned[lang].chat, pinned[lang].video2]);
    }
    expect([getCopy("en").hero.keyword, getCopy("en").s2.keyword, getCopy("en").video2.keyword]).toEqual(["SELLS", "HEAVY", "ARRIVED"]);
    expect([getCopy("es").hero.keyword, getCopy("es").s2.keyword, getCopy("es").video2.keyword]).toEqual(["VENDE", "PESADO", "LLEGÓ"]);
  });

  it("keeps the approved Portuguese (hero title changed on 2026-11-16, the rest untouched)", () => {
    const pt = getCopy("pt");
    expect(pt.hero.title).toBe("MARKETING COM\nIA QUE VENDE");
    expect(pt.hero.keyword).toBe("VENDE");
    expect(pt.s2.title).toBe("IA FAZ\nO TRABALHO\nPESADO");
    expect(pt.video2.title).toBe("SEU PRÓXIMO\nCLIENTE JÁ\nCHEGOU");
    expect(pt.status).toBe("final");
  });

  it("en and es are approved (final) by the João Victor, in the copy and in the legal texts", () => {
    for (const lang of others) {
      expect(getCopy(lang).status).toBe("final");
      expect(getLegal(lang).status).toBe("final");
    }
  });
});

describe("hero thought line, client logos label and the section 3 flow", () => {
  for (const lang of LANGS) {
    it(`${lang}: 3 thought phrases, the logos label and the 3-step flow (Marketing, support, CRM), each with items and a text`, () => {
      const c = getCopy(lang);
      expect(c.hero.thoughts).toHaveLength(3);
      expect(c.logos.label.trim()).not.toBe("");
      expect(c.logos.listLabel.trim()).not.toBe("");
      expect(c.s2.flow.steps).toHaveLength(3);
      for (const step of c.s2.flow.steps) {
        expect(step.name.trim()).not.toBe("");
        expect(step.text.trim()).not.toBe("");
        expect(step.items.length).toBeGreaterThanOrEqual(2);
      }
      expect(c.s2.flow.label.trim()).not.toBe("");
      expect(c.s2.flow.caption.trim()).not.toBe("");
    });

    it(`${lang}: the hero no longer has the "support" tagline`, () => {
      expect(getCopy(lang).hero).not.toHaveProperty("support");
    });
  }

  it("pt flow covers Marketing (creative, ads, performance), Atendimento (chatbot) and CRM, in order", () => {
    const steps = getCopy("pt").s2.flow.steps;
    expect(steps.map((s) => s.name)).toEqual(["Marketing", "Atendimento", "CRM"]);
    expect(steps[0].items).toEqual(["Criativo", "Ads", "Performance"]);
    expect(steps[1].items.join(" ")).toContain("Chatbot");
  });
});

describe("legal texts have the same shape in every language", () => {
  for (const lang of others) {
    it(`${lang} mirrors pt`, () => {
      expect(shape(getLegal(lang))).toEqual(shape(getLegal("pt")));
    });
  }

  for (const lang of LANGS) {
    it(`${lang}: paragraphs are filled and pt is final`, () => {
      const legal = getLegal(lang);
      for (const [path, value] of leaves(legal)) {
        if (typeof value === "string") expect(value.trim(), path).not.toBe("");
      }
      expect(legal.privacy.paragraphs.length).toBe(getLegal("pt").privacy.paragraphs.length);
      expect(legal.terms.paragraphs.length).toBe(getLegal("pt").terms.paragraphs.length);
    });
  }

  it("pt legal is final (approved by the João Victor)", () => {
    expect(getLegal("pt").status).toBe("final");
  });
});
