// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { newEventId, pageTypeFor, pushEvent } from "../src/lib/tracking/datalayer";

type W = Window & { dataLayer?: unknown[] };

beforeEach(() => {
  (window as W).dataLayer = undefined;
  document.documentElement.lang = "pt-BR";
  window.history.replaceState({}, "", "/");
});
afterEach(() => (window as W).dataLayer = undefined);

describe("pageTypeFor", () => {
  it("legal pages in every language are 'legal', everything else is 'home'", () => {
    for (const p of ["/privacidade", "/termos", "/en/privacy", "/en/terms", "/es/privacidad", "/es/terminos", "/privacidade/"]) expect(pageTypeFor(p), p).toBe("legal");
    for (const p of ["/", "/en", "/es", "/qualquer"]) expect(pageTypeFor(p), p).toBe("home");
  });
});

describe("pushEvent", () => {
  it("creates the dataLayer and adds lang and page_type to the event", () => {
    pushEvent("cta_click", { cta_id: "header_contact", section: "header" });
    expect((window as W).dataLayer).toEqual([{ event: "cta_click", cta_id: "header_contact", section: "header", lang: "pt", page_type: "home" }]);
  });

  it("drops undefined params and reads the page type from the current URL", () => {
    window.history.replaceState({}, "", "/en/privacy");
    document.documentElement.lang = "en";
    pushEvent("email_click", { section: undefined });
    const [pushed] = (window as W).dataLayer as Record<string, unknown>[];
    expect(pushed).toEqual({ event: "email_click", lang: "en", page_type: "legal" });
    expect("section" in pushed).toBe(false);
  });

  it("appends to an existing dataLayer instead of replacing it", () => {
    (window as W).dataLayer = [{ existing: true }];
    pushEvent("form_start", { form_id: "contact_footer" });
    expect((window as W).dataLayer).toHaveLength(2);
  });
});

describe("newEventId", () => {
  it("is unique", () => {
    expect(new Set(Array.from({ length: 50 }, newEventId)).size).toBe(50);
  });
});
