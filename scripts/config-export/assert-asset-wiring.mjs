import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isExportableUrl } from './sync-asset-controls.mjs';

const QUOTED_URL = /(['"`])((?:https?:\/\/file\.craft\.qq\.com\/|\/Game\/|Game\/)[^'"`\\]*)\1/g;

function walkTsFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsFiles(path, acc);
      continue;
    }
    if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) acc.push(path);
  }
  return acc;
}

function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

export function findHardcodedAssetUrls(projectRoot) {
  const srcRoot = join(projectRoot, 'src');
  const found = [];
  for (const file of walkTsFiles(srcRoot)) {
    const text = readFileSync(file, 'utf8');
    if (text.includes('configs/assets.json')) continue;
    for (const match of text.matchAll(QUOTED_URL)) {
      const url = match[2].trim();
      if (!isExportableUrl(url)) continue;
      found.push({ file: relative(projectRoot, file), url });
    }
  }
  return found;
}

export function findMissingAssetSchemas(projectRoot) {
  const assets = readJson(join(projectRoot, 'configs', 'assets.json'), {});
  const snapshot = readJson(join(projectRoot, 'unified_data_control_config.json'), []);
  if (!assets || typeof assets !== 'object' || Array.isArray(assets)) return [];
  const schemas = new Set(
    (Array.isArray(snapshot) ? snapshot : [])
      .map((entry) => entry?.schema)
      .filter((schema) => typeof schema === 'string'),
  );
  const missing = [];
  for (const [name, value] of Object.entries(assets)) {
    if (!isExportableUrl(value)) continue;
    if (!schemas.has(`assets.${name}`)) missing.push(name);
  }
  return missing;
}

export function assertAssetsWired(projectRoot) {
  const literals = findHardcodedAssetUrls(projectRoot);
  if (literals.length) {
    const lines = literals.map((item) => `${item.file}: ${item.url}`).join('\n');
    throw new Error(`资源地址写在源码里，未从 configs/assets.json 导入：\n${lines}`);
  }
  const missing = findMissingAssetSchemas(projectRoot);
  if (missing.length) {
    throw new Error(`configs/assets.json 的这些键没有进入 unified_data_control_config.json：${missing.join(', ')}`);
  }
}
