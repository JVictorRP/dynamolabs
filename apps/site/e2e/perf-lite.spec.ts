import { expect, test } from "@playwright/test";

// Modo leve (src/lib/perf): ?perf=lite o liga à força; sem isso, o navegador automatizado nunca é rebaixado
// (o computador do teste não diz nada sobre o do cliente). Só em desktop: o conjunto de frames "grande" só existe nele.
test.skip(({ isMobile }) => isMobile, "o modo leve troca os frames grandes (desktop) pelos pequenos");

const THOUGHT = "Analisando seu público…";

test("full quality by default: the big frames, the smooth scroll and the decorative thought line", async ({ page }) => {
  const frames: string[] = [];
  page.on("request", (r) => /\/frames\/v1\/(desktop|mobile)\/\d+\.webp/.test(r.url()) && frames.push(r.url()));
  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.__dynamo?.settle?.["hero-s2"]));
  await page.evaluate(() => window.__dynamo!.settle!["hero-s2"]());
  await expect(page.locator("html")).toHaveAttribute("data-perf", "full");
  await expect(page.locator("html")).toHaveClass(/lenis/);
  expect(frames.length).toBeGreaterThan(0);
  expect(frames.every((u) => u.includes("/desktop/"))).toBe(true);
  await expect(page.getByText(THOUGHT).first()).toBeAttached();
});

test("?perf=lite: only the small frames (even on a big screen), native scroll, no decorative animation, and the site still works", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const frames: string[] = [];
  page.on("request", (r) => /\/frames\/v1\/(desktop|mobile)\/\d+\.webp/.test(r.url()) && frames.push(r.url()));
  await page.goto("/?perf=lite");
  await page.waitForFunction(() => Boolean(window.__dynamo?.settle?.["hero-s2"]));
  await page.evaluate(() => window.__dynamo!.settle!["hero-s2"]());
  await expect(page.locator("html")).toHaveAttribute("data-perf", "lite");
  await expect(page.locator("html")).not.toHaveClass(/lenis/);
  expect(frames.length).toBeGreaterThan(0);
  expect(frames.every((u) => u.includes("/mobile/"))).toBe(true);
  expect(new Set(frames).size).toBeLessThanOrEqual(10 + 1); // a janela menor (10) e o primeiro frame fixo
  await expect(page.getByText(THOUGHT)).toHaveCount(0);
  // O resto da página continua inteiro: um título, o CTA, e rolar até o fim sem erro.
  await expect(page.locator("h1")).toHaveCount(1);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForFunction(() => Boolean(window.__dynamo?.settle?.video2));
  await page.evaluate(() => window.__dynamo!.settle!.video2());
  await expect(page.locator("[data-cta]").first()).toBeAttached();
  expect(errors).toEqual([]);
});

test("?perf=lite drops the background blur of the menu (a heavy effect on weak GPUs) and keeps it readable", async ({ page }) => {
  await page.goto("/?perf=lite");
  await page.evaluate(() => window.scrollTo(0, 2200)); // o menu vira vidro ao rolar o hero
  await page.waitForTimeout(900);
  const bar = page.locator("header [aria-hidden='true'].perf-blur").first();
  const style = await bar.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { filter: cs.backdropFilter, bg: cs.backgroundColor };
  });
  expect(style.filter).toBe("none");
  const alpha = Number(style.bg.match(/[\d.]+/g)![3] ?? 1);
  expect(alpha).toBeGreaterThanOrEqual(0.9);
});

test("a stage far from the screen releases its decoded frames and gets them back when it returns", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.__dynamo?.settle?.["hero-s2"]));
  await page.evaluate(() => window.__dynamo!.settle!["hero-s2"]());
  const before = await page.locator('[data-stage="hero-s2"] canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL().length);
  expect(before).toBeGreaterThan(0);
  // Vai ao fim da página (a mais de 1,5 tela do hero) e volta ao topo: o hero precisa voltar a desenhar o frame certo.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__dynamo!.settle!["hero-s2"]());
  await expect(page.locator('[data-stage="hero-s2"] [data-renderer]')).toHaveAttribute("data-renderer", /webgl|canvas2d/);
  expect(await page.evaluate(() => window.__dynamo!.progress["hero-s2"])).toBeLessThan(0.05);
});
