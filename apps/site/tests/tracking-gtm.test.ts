import { describe, expect, it } from "vitest";
import { CONSENT_COOKIE, GTM_ID, trackingEnabled } from "../src/lib/tracking/config";
import { consentBootstrap, gtmLoader } from "../src/lib/tracking/gtm";

describe("trackingEnabled", () => {
  it("is on only in a production build, never in dev or in the e2e build", () => {
    expect(trackingEnabled({ NODE_ENV: "production" })).toBe(true);
    expect(trackingEnabled({ NODE_ENV: "development" })).toBe(false);
    expect(trackingEnabled({ NODE_ENV: "test" })).toBe(false);
    expect(trackingEnabled({ NODE_ENV: "production", NEXT_PUBLIC_E2E: "1" })).toBe(false);
  });
});

describe("consent bootstrap and GTM loader", () => {
  it("both scripts are valid JavaScript", () => {
    expect(() => new Function(consentBootstrap())).not.toThrow();
    expect(() => new Function(gtmLoader(GTM_ID))).not.toThrow();
  });

  it("sets every consent signal to denied by default, before anything else loads", () => {
    const script = consentBootstrap();
    for (const s of ["ad_storage", "ad_user_data", "ad_personalization", "analytics_storage"]) expect(script).toContain(`${s}:'denied'`);
    expect(script).toContain("'consent','default'");
    expect(script).not.toContain("googletagmanager");
  });

  it("restores a previous 'granted' choice from the cookie, never a 'denied' one as granted", () => {
    const run = (cookie: string) => {
      const dataLayer: unknown[] = [];
      const doc = { cookie };
      // `dataLayer` é global no navegador; aqui entra como parâmetro, apontando para o mesmo array de `window`.
      new Function("window", "document", "dataLayer", consentBootstrap())({ dataLayer }, doc, dataLayer);
      return dataLayer.map((a) => Array.from(a as ArrayLike<unknown>));
    };
    expect(run("a=1").map((c) => c[1])).toEqual(["default"]);
    expect(run(`${CONSENT_COOKIE}=denied`).map((c) => c[1])).toEqual(["default"]);
    const granted = run(`x=1; ${CONSENT_COOKIE}=granted`);
    expect(granted.map((c) => c[1])).toEqual(["default", "update"]);
    expect(granted[1][2]).toMatchObject({ ad_storage: "granted", analytics_storage: "granted" });
  });

  it("the loader points at this container id", () => {
    expect(gtmLoader("GTM-TESTE")).toContain("'GTM-TESTE'");
    expect(gtmLoader(GTM_ID)).toContain("googletagmanager.com/gtm.js");
  });
});
