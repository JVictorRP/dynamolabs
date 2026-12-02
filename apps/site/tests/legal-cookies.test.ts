import { describe, expect, it } from "vitest";
import { getCopy } from "../src/content/copy/index";
import { getLegal } from "../src/content/legal/index";
import { LANGS } from "../src/lib/i18n/config";

// O aviso de cookies aponta para a política de privacidade: ela precisa dizer o que o aviso pede para aceitar.
describe("a política de privacidade explica o rastreamento (LGPD)", () => {
  for (const lang of LANGS) {
    const text = () => getLegal(lang).privacy.paragraphs.join("\n");

    it(`${lang}: nomeia o Google Analytics, o Pixel da Meta e o cookie da escolha, e diz que o consentimento pode ser retirado`, () => {
      const t = text();
      expect(t).toMatch(/Google Analytics/);
      expect(t).toMatch(/Meta/);
      expect(t).toMatch(/dy_consent/);
      expect(t).toMatch(/180/);
      expect(t).toContain(getCopy(lang).consent.preferences); // diz onde mudar a escolha, com o mesmo nome do link do rodapé
    });

    it(`${lang}: mantém os parágrafos antigos (formulário e exclusão de dados)`, () => {
      expect(getLegal(lang).privacy.paragraphs.length).toBeGreaterThanOrEqual(6);
    });
  }
});
