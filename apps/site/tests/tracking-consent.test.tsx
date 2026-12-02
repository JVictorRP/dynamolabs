// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ConsentBanner } from "../src/components/ConsentBanner";
import { getCopy } from "../src/content/copy/index";
import { CONSENT_COOKIE } from "../src/lib/tracking/config";
import { CookiePreferences } from "../src/components/CookiePreferences";
import { openConsentPreferences, readConsent } from "../src/lib/tracking/consent";

type W = Window & { dataLayer?: unknown[] };
const copy = getCopy("pt").consent;
const banner = () => render(<ConsentBanner copy={copy} privacyHref="/privacidade" />);
/** O gtag empurra um objeto `arguments`; em JS ele só se reconhece por esta etiqueta (o constructor dele é Object). */
const commands = (dl: unknown[]) => dl.filter((x) => Object.prototype.toString.call(x) === "[object Arguments]").map((x) => Array.from(x as ArrayLike<unknown>));
const clearCookie = () => (document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/`);

beforeEach(() => {
  clearCookie();
  (window as W).dataLayer = [];
});
afterEach(() => {
  cleanup();
  clearCookie();
});

describe("readConsent", () => {
  it("reads granted/denied and treats anything else as 'not chosen yet'", () => {
    expect(readConsent(`a=1; ${CONSENT_COOKIE}=granted`)).toBe("granted");
    expect(readConsent(`${CONSENT_COOKIE}=denied`)).toBe("denied");
    expect(readConsent("a=1")).toBeNull();
    expect(readConsent(`${CONSENT_COOKIE}=maybe`)).toBeNull();
  });
});

describe("ConsentBanner", () => {
  it("shows when the visitor has not chosen, with refuse and accept side by side and a link to the policy", () => {
    banner();
    expect(screen.getByRole("region", { name: copy.label })).toBeTruthy();
    expect(screen.getByRole("button", { name: copy.refuse })).toBeTruthy();
    expect(screen.getByRole("button", { name: copy.accept })).toBeTruthy();
    expect(screen.getByRole("link", { name: copy.policy }).getAttribute("href")).toBe("/privacidade");
  });

  it("stays hidden once a choice is stored", () => {
    document.cookie = `${CONSENT_COOKIE}=denied; Path=/`;
    banner();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("accept stores 'granted', tells GTM all four signals are granted and fires consent_granted", () => {
    banner();
    fireEvent.click(screen.getByRole("button", { name: copy.accept }));
    expect(readConsent(document.cookie)).toBe("granted");
    expect(screen.queryByRole("region")).toBeNull();

    const dl = (window as W).dataLayer as unknown[];
    const update = commands(dl).find((c) => c[1] === "update");
    expect(update?.[0]).toBe("consent");
    expect(update?.[2]).toEqual({ ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted", analytics_storage: "granted" });
    expect(dl.some((x) => (x as { event?: string }).event === "consent_granted")).toBe(true);
  });

  it("refuse stores 'denied', keeps every signal denied and never fires consent_granted", () => {
    banner();
    fireEvent.click(screen.getByRole("button", { name: copy.refuse }));
    expect(readConsent(document.cookie)).toBe("denied");

    const dl = (window as W).dataLayer as unknown[];
    expect(dl.some((x) => (x as { event?: string }).event === "consent_granted")).toBe(false);
    const update = commands(dl).find((c) => c[1] === "update");
    expect(update).toBeTruthy();
    expect(Object.values(update?.[2] as Record<string, string>).every((v) => v === "denied")).toBe(true);
  });
});

describe("denying (or changing your mind to deny) removes the measurement cookies already set", () => {
  const names = () => document.cookie.split("; ").map((c) => c.split("=")[0]);

  it("refuse erases _ga, _ga_<id>, _fbp, _fbc and _gcl_au, and keeps only the choice cookie", () => {
    for (const n of ["_ga", "_ga_2S0NL04MN3", "_fbp", "_fbc", "_gcl_au", "outro"]) document.cookie = `${n}=1; Path=/`;
    banner();
    fireEvent.click(screen.getByRole("button", { name: copy.refuse }));
    const left = names();
    for (const n of ["_ga", "_ga_2S0NL04MN3", "_fbp", "_fbc", "_gcl_au"]) expect(left, n).not.toContain(n);
    expect(left).toContain(CONSENT_COOKIE);
    expect(left).toContain("outro"); // nada além dos cookies de medição é tocado
    document.cookie = "outro=; Max-Age=0; Path=/";
  });

  it("accept leaves the measurement cookies alone", () => {
    document.cookie = "_ga=1; Path=/";
    banner();
    fireEvent.click(screen.getByRole("button", { name: copy.accept }));
    expect(names()).toContain("_ga");
    document.cookie = "_ga=; Max-Age=0; Path=/";
  });
});

describe("cookie preferences (changing the choice later)", () => {
  it("openConsentPreferences brings the banner back even after a choice was stored", () => {
    document.cookie = `${CONSENT_COOKIE}=granted; Path=/`;
    banner();
    expect(screen.queryByRole("region")).toBeNull();
    openConsentPreferences();
    return screen.findByRole("region", { name: copy.label });
  });

  it("the footer link calls it, and the new choice replaces the old one", async () => {
    document.cookie = `${CONSENT_COOKIE}=granted; Path=/`;
    render(
      <>
        <ConsentBanner copy={copy} privacyHref="/privacidade" />
        <CookiePreferences label={copy.preferences} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: copy.preferences }));
    fireEvent.click(await screen.findByRole("button", { name: copy.refuse }));
    expect(readConsent(document.cookie)).toBe("denied");
    expect(screen.queryByRole("region")).toBeNull();
  });
});
