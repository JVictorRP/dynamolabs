#!/usr/bin/env node
/**
 * Vídeo → frames WebP + manifest.json, para o scrub por scroll.
 *
 *   node scripts/build-frames.mjs --id v1 --input <video> --focus '<json>' [--upscale] [--mobile-input <video>]
 *   node scripts/build-frames.mjs --id v1 --mobile-input <video> --mobile-only      (refaz só a camada mobile)
 *
 * - Descarta o quadro com a moldura vermelha do gerador (e os seguintes).
 * - `--upscale`: amplia 720p para 1080p com nitidez (vídeo de menor resolução).
 * - Grão fino só de luminância (uniformiza os dois vídeos e disfarça a diferença de resolução).
 * - Duas larguras: 1920 (desktop) e 960 (mobile). Nomes 0001.webp… (1-based).
 * - `--mobile-input`: a camada mobile sai de outro vídeo (ex.: vertical, 720×1280), em tamanho nativo e reamostrada para o
 *   mesmo número de quadros do desktop (o scroll usa o mesmo índice nas duas camadas).
 * - `--mobile-only`: mantém `desktop/` e o foco do manifesto e refaz só `mobile/` e `poster-mobile.webp`.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isRedBoxFrame, selectFrames } from "./lib/frame-plan.ts";
import { stampManifest } from "./lib/frames-version.ts";

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(here, "..");
const GRAIN = "noise=c0s=7:c0f=t+u:c1s=0:c2s=0";
const SCAN_TAIL = 12; // quantos quadros finais examinar à procura da moldura

function parseArgs(argv) {
  const args = { upscale: false, mobileOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--upscale") args.upscale = true;
    else if (a === "--mobile-only") args.mobileOnly = true;
    else if (a.startsWith("--")) args[a.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = argv[++i];
  }
  const ok = args.mobileOnly ? args.mobileInput : args.input && args.focus;
  if (!["v1", "v2"].includes(args.id) || !ok) {
    console.error("uso: build-frames.mjs --id v1|v2 --input <video> --focus '<json>' [--upscale] [--mobile-input <video>]\n     build-frames.mjs --id v1|v2 --mobile-input <video> --mobile-only");
    process.exit(2);
  }
  return args;
}

function run(cmd, cmdArgs, opts = {}) {
  const r = spawnSync(cmd, cmdArgs, { maxBuffer: 1024 * 1024 * 512, ...opts });
  if (r.status !== 0) throw new Error(`${cmd} falhou:\n${r.stderr?.toString().slice(-2000)}`);
  return r.stdout;
}

function probe(file, entries, extra = []) {
  const out = run("ffprobe", ["-v", "error", "-select_streams", "v:0", ...extra, "-show_entries", `stream=${entries}`, "-of", "json", file]);
  return JSON.parse(out.toString()).streams[0];
}

/** Primeiro índice (absoluto) entre os últimos quadros que contém a moldura vermelha, ou null. */
function findRedBoxFrame(input, total, width, height) {
  const start = Math.max(0, total - SCAN_TAIL);
  const raw = run("ffmpeg", ["-v", "error", "-i", input, "-vf", `select='gte(n,${start})'`, "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  const size = width * height * 3;
  for (let i = 0; i * size + size <= raw.length; i++) {
    const frame = new Uint8Array(raw.buffer, raw.byteOffset + i * size, size);
    if (isRedBoxFrame(frame, width, height)) return start + i;
  }
  return null;
}

function encodeTier({ input, outDir, keep, upscale, tierWidth }) {
  mkdirSync(outDir, { recursive: true });
  for (const f of readdirSync(outDir)) if (f.endsWith(".webp")) rmSync(resolve(outDir, f));
  const base = upscale ? "scale=1920:1080:flags=lanczos,unsharp=5:5:0.8:5:5:0.0" : "scale=1920:-2:flags=lanczos";
  const chain = [`select='lt(n,${keep})'`, base, tierWidth === 960 ? "scale=960:-2:flags=lanczos" : null, GRAIN].filter(Boolean).join(",");
  run("ffmpeg", ["-v", "error", "-y", "-i", input, "-vf", chain, "-fps_mode", "passthrough", "-c:v", "libwebp", "-quality", "80", resolve(outDir, "%04d.webp")]);
  const files = readdirSync(outDir).filter((f) => f.endsWith(".webp")).sort();
  const height = probe(resolve(outDir, files[0]), "height").height;
  const bytes = files.reduce((sum, f) => sum + statSync(resolve(outDir, f)).size, 0);
  return { count: files.length, height, bytes };
}

/** Camada mobile a partir de um vídeo próprio (ex.: vertical): tamanho nativo, `keep` quadros espalhados, mesma granulação. */
function encodeMobileFrom({ input, outDir, keep }) {
  const { width, height, nb_read_frames } = probe(input, "width,height,nb_read_frames", ["-count_frames"]);
  const total = Number(nb_read_frames);
  const redFrom = findRedBoxFrame(input, total, width, height);
  const usable = redFrom === null ? total : redFrom;
  console.log(`mobile: ${total} quadros lidos (${width}×${height}), moldura vermelha ${redFrom === null ? "não encontrada" : `a partir do índice ${redFrom}`} → ${usable} utilizáveis, ${keep} mantidos`);
  mkdirSync(outDir, { recursive: true });
  for (const f of readdirSync(outDir)) if (f.endsWith(".webp")) rmSync(resolve(outDir, f));
  // Escolhe `keep` quadros espalhados por igual (primeiro e último incluídos): n é escolhido se for o quadro mais perto de algum k·(usable−1)/(keep−1).
  const ratio = (usable - 1) / (keep - 1);
  const select = `select='lt(n\\,${usable})*eq(round(round(n/${ratio})*${ratio})\\,n)'`;
  run("ffmpeg", ["-v", "error", "-y", "-i", input, "-vf", [select, GRAIN].join(","), "-fps_mode", "passthrough", "-c:v", "libwebp", "-quality", "80", resolve(outDir, "%04d.webp")]);
  const files = readdirSync(outDir).filter((f) => f.endsWith(".webp")).sort();
  const bytes = files.reduce((sum, f) => sum + statSync(resolve(outDir, f)).size, 0);
  return { count: files.length, width, height, bytes };
}

const args = parseArgs(process.argv.slice(2));
const root = resolve(siteRoot, "public/frames", args.id);
const manifestPath = resolve(root, "manifest.json");
const mb = (n) => (n / 1024 / 1024).toFixed(1);

/** Pôsteres leves do primeiro frame (embutidos no HTML da página): menores e mais comprimidos que os frames cheios. */
function writePoster(tier, width) {
  run("ffmpeg", ["-v", "error", "-y", "-i", resolve(root, tier, "0001.webp"), "-vf", `scale=${width}:-2`, "-c:v", "libwebp", "-quality", "55", resolve(root, `poster-${tier}.webp`)]);
}

let manifest;
let summary;
if (args.mobileOnly) {
  const previous = JSON.parse(readFileSync(manifestPath, "utf8"));
  const mobile = encodeMobileFrom({ input: resolve(args.mobileInput), outDir: resolve(root, "mobile"), keep: previous.frames });
  if (mobile.count !== previous.frames) throw new Error(`contagem inesperada: mobile ${mobile.count}, esperado ${previous.frames}`);
  writePoster("mobile", 540);
  manifest = { ...previous, tiers: { ...previous.tiers, mobile: { width: mobile.width, height: mobile.height } } };
  summary = `só mobile ${mb(mobile.bytes)} MB`;
} else {
  const input = resolve(args.input);
  const { width, height, nb_read_frames } = probe(input, "width,height,nb_read_frames", ["-count_frames"]);
  const total = Number(nb_read_frames);
  const dropFrom = findRedBoxFrame(input, total, width, height);
  const keep = selectFrames(total, dropFrom).length;
  console.log(`${args.id}: ${total} frames lidos, moldura vermelha ${dropFrom === null ? "não encontrada" : `a partir do índice ${dropFrom}`} → ${keep} mantidos`);

  const desktop = encodeTier({ input, outDir: resolve(root, "desktop"), keep, upscale: args.upscale, tierWidth: 1920 });
  const mobile = args.mobileInput
    ? encodeMobileFrom({ input: resolve(args.mobileInput), outDir: resolve(root, "mobile"), keep })
    : { ...encodeTier({ input, outDir: resolve(root, "mobile"), keep, upscale: args.upscale, tierWidth: 960 }), width: 960 };
  if (desktop.count !== keep || mobile.count !== keep) throw new Error(`contagem inesperada: desktop ${desktop.count}, mobile ${mobile.count}, esperado ${keep}`);
  writePoster("desktop", 1280);
  writePoster("mobile", args.mobileInput ? 540 : 640);
  manifest = {
    id: args.id,
    frames: keep,
    tiers: { desktop: { width: 1920, height: desktop.height }, mobile: { width: mobile.width, height: mobile.height } },
    pathPattern: `/frames/${args.id}/{tier}/{n}.webp`,
    focus: JSON.parse(args.focus),
  };
  summary = `desktop ${mb(desktop.bytes)} MB · mobile ${mb(mobile.bytes)} MB`;
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
// Carimba a versão dos frames no manifest e na URL (cache imutável sem arquivos antigos presos no navegador).
const version = stampManifest(resolve(siteRoot, "public/frames"), args.id);
console.log(`${args.id}: versão ${version} · ${summary} → ${manifestPath}`);
