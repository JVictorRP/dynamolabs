import { expect, test, type Page } from "@playwright/test";

// Rolagem guiada: um clique da roda do mouse pula (animado, ~1,2 s) para a próxima seção. Só desktop: o mouse não existe no celular.
test.skip(({ isMobile }) => isMobile, "roda de mouse só existe no desktop");

type Id = "hero-s2" | "chat" | "video2";
const progress = (page: Page, id: Id) => page.evaluate((i) => window.__dynamo?.progress[i] ?? 0, id);
async function open(page: Page, query = "") {
  await page.goto(`/${query}`);
  await page.waitForFunction(() => Boolean(window.__dynamo?.settle?.["hero-s2"]));
  await page.mouse.move(700, 450);
}
const lenisOn = (page: Page) => page.waitForFunction(() => document.documentElement.classList.contains("lenis"));
async function settleAt(page: Page, id: Id, target: number) {
  await page.waitForFunction(([i, t]) => Math.abs((window.__dynamo?.progress[i as Id] ?? -1) - (t as number)) < 0.03, [id, target] as const, { timeout: 10_000 });
}

test("each wheel click goes to the next section: clients strip, flow, chat opening, closing video, and back (the chat itself scrolls freely)", async ({ page }) => {
  await open(page);
  await lenisOn(page);
  await page.mouse.wheel(0, 100);
  await settleAt(page, "hero-s2", 0.52); // faixa de clientes (seção 2), com um só clique
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, 100);
  await settleAt(page, "hero-s2", 0.84); // controle do fluxo (seção 3) inteiro
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, 100);
  await settleAt(page, "chat", 0.16); // abertura do chat: celular no lugar, conversa por começar
  await page.waitForTimeout(400);
  // Dentro do chat a rolagem é livre: um clique anda cerca de um clique (não pula para a conversa completa).
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(600);
  expect(await progress(page, "chat")).toBeLessThan(0.3);
  await page.evaluate(() => {
    const w = document.querySelector<HTMLElement>('[data-stage="chat"]')!;
    window.scrollTo(0, w.getBoundingClientRect().top + window.scrollY + (w.offsetHeight - window.innerHeight) * 0.9);
  });
  await settleAt(page, "chat", 0.9); // conversa completa
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, 100);
  await settleAt(page, "video2", 0.92);
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, -100);
  await settleAt(page, "chat", 0.9);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const w = document.querySelector<HTMLElement>('[data-stage="chat"]')!;
    window.scrollTo(0, w.getBoundingClientRect().top + window.scrollY + (w.offsetHeight - window.innerHeight) * 0.16);
  });
  await settleAt(page, "chat", 0.16);
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, -100);
  await settleAt(page, "hero-s2", 0.84);
});

test("two quick clicks are one gesture: they go to the clients strip, not past it", async ({ page }) => {
  await open(page);
  await lenisOn(page);
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(150);
  await page.mouse.wheel(0, 100);
  await settleAt(page, "hero-s2", 0.52);
  await page.waitForTimeout(500);
  expect(await progress(page, "chat")).toBeLessThan(0.05);
  expect(await progress(page, "hero-s2")).toBeLessThan(0.56);
});

test("a click up at the top of the page does nothing, and a click down from the footer does not trap the scroll", async ({ page }) => {
  await open(page);
  await lenisOn(page);
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(5);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 100); // já no fim: nada a fazer, nenhum erro, a página continua respondendo
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(before - 1);
});

test("?scroll=free keeps the free wheel scroll: a click moves about one notch, not a whole section", async ({ page }) => {
  await open(page, "?scroll=free");
  await lenisOn(page);
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(1500);
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(50);
  expect(y).toBeLessThan(400);
});

test("light mode (weak device) has no guided scroll: the browser's own wheel scroll", async ({ page }) => {
  await open(page, "?perf=lite");
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(1500);
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(50);
  expect(y).toBeLessThan(400);
});

test("the keyboard is not guided: Page Down scrolls a normal screenful, not a section", async ({ page }) => {
  await open(page);
  await lenisOn(page);
  await page.locator("body").click({ position: { x: 700, y: 450 } });
  await page.keyboard.press("PageDown");
  await page.waitForTimeout(1500);
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(300);
  expect(y).toBeLessThan(1500);
});
