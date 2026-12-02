import { describe, expect, it } from "vitest";
import { classifyLink } from "../src/lib/tracking/classify";

describe("classifyLink", () => {
  it("WhatsApp links (wa.me, api.whatsapp.com) become whatsapp_click", () => {
    expect(classifyLink({ href: "https://wa.me/5527936185998", section: "footer" })).toEqual({ event: "whatsapp_click", params: { cta_id: undefined, section: "footer" } });
    expect(classifyLink({ href: "https://api.whatsapp.com/send?phone=5527936185998", ctaId: "x" })?.event).toBe("whatsapp_click");
  });

  it("a WhatsApp CTA is whatsapp_click, not cta_click (the more specific event wins)", () => {
    expect(classifyLink({ href: "https://wa.me/55", ctaId: "hero_whatsapp" })?.event).toBe("whatsapp_click");
  });

  it("mailto becomes email_click without leaking the address", () => {
    const r = classifyLink({ href: "mailto:contato@dynamo.business", section: "footer" });
    expect(r).toEqual({ event: "email_click", params: { section: "footer" } });
    expect(JSON.stringify(r)).not.toContain("contato@");
  });

  it("Instagram and LinkedIn become social_click with the network", () => {
    expect(classifyLink({ href: "https://www.instagram.com/dynamo", section: "footer" })?.params.network).toBe("instagram");
    expect(classifyLink({ href: "https://linkedin.com/company/dynamo" })?.params.network).toBe("linkedin");
  });

  it("a link with data-cta-id becomes cta_click with its id, section and destination", () => {
    expect(classifyLink({ href: "#contato", ctaId: "header_contact", section: "header" })).toEqual({
      event: "cta_click",
      params: { cta_id: "header_contact", section: "header", destination: "#contato" },
    });
  });

  it("language switcher links become language_change", () => {
    expect(classifyLink({ href: "/en", inLanguageSwitcher: true })).toEqual({ event: "language_change", params: { destination: "/en" } });
  });

  it("anything else is not tracked (nav anchors, legal pages, unrelated hosts)", () => {
    expect(classifyLink({ href: "#chatbot" })).toBeNull();
    expect(classifyLink({ href: "/privacidade" })).toBeNull();
    expect(classifyLink({ href: "https://example.com/wa.me" })).toBeNull();
    expect(classifyLink({ href: "https://notwa.me/x" })).toBeNull();
  });
});
