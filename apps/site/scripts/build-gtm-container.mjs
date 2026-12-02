#!/usr/bin/env node
/**
 * `node apps/site/scripts/build-gtm-container.mjs`: gera docs/tracking/gtm-container-dynamo.json, o contêiner do GTM
 * para importar em tagmanager.google.com (Administrador > Importar contêiner). Rode de novo ao mudar os eventos.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GA4_ID, GTM_ID, META_DATASET_ID } from "../src/lib/tracking/config.ts";
import { buildContainer } from "./lib/gtm-container.ts";

const out = resolve(dirname(fileURLToPath(import.meta.url)), "../../../docs/tracking/gtm-container-dynamo.json");
const json = buildContainer({ publicId: GTM_ID, ga4Id: GA4_ID, metaDatasetId: META_DATASET_ID, exportTime: new Date().toISOString().replace("T", " ").slice(0, 19) });

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(json, null, 2)}\n`);
console.log(`Gerado: ${out}`);
