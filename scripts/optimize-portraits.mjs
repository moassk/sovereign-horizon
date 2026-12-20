#!/usr/bin/env node
/**
 * Standalone Offline Portrait Optimizer & 2x2 Sprite-Sheet Slicer (M2.5-B).
 * Uses `sharp` (devDependency ONLY — never bundled into client code).
 *
 * Mode A (default):
 *   npm run portraits:optimize
 *   Converts all .png / .jpg / .jpeg portraits in `public/assets/portraits/`
 *   into crisp 256x256 .webp (quality 84) and removes oversized originals.
 *
 * Mode B (2x2 sprite-sheet slicer):
 *   node scripts/optimize-portraits.mjs --slice <sheetPath> <tlId> <trId> <blId> <brId>
 *   Cleanly slices any square 2x2 portrait grid into 4 individual 256x256 .webp
 *   files directly inside `public/assets/portraits/`.
 */
import { readdir, stat, unlink } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import sharp from 'sharp';

const PORTRAITS_DIR = resolve(process.cwd(), 'public', 'assets', 'portraits');
const TARGET_SIZE = 256;
const WEBP_QUALITY = 84;
const SOURCE_EXTS = new Set(['.png', '.jpg', '.jpeg']);

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function optimizeDirectory() {
  const entries = await readdir(PORTRAITS_DIR);
  const targets = entries.filter((f) => SOURCE_EXTS.has(extname(f).toLowerCase()));

  if (targets.length === 0) {
    const webps = entries.filter((f) => extname(f).toLowerCase() === '.webp');
    console.log(`[portraits:optimize] No .png/.jpg/.jpeg originals to convert. Found ${webps.length} .webp portrait(s).`);
    return;
  }

  let totalBefore = 0;
  let totalAfter = 0;

  for (const file of targets) {
    const srcPath = join(PORTRAITS_DIR, file);
    const stem = basename(file, extname(file));
    const dstPath = join(PORTRAITS_DIR, `${stem}.webp`);

    const beforeStat = await stat(srcPath);
    totalBefore += beforeStat.size;

    await sharp(srcPath)
      .resize(TARGET_SIZE, TARGET_SIZE, { fit: 'cover', position: 'attention' })
      .webp({ quality: WEBP_QUALITY, effort: 5 })
      .toFile(dstPath);

    const afterStat = await stat(dstPath);
    totalAfter += afterStat.size;

    // Remove oversized original after verified .webp write
    if (afterStat.size > 0) {
      await unlink(srcPath);
    }

    console.log(
      `  ✓ ${file} (${formatKb(beforeStat.size)}) -> ${stem}.webp (${formatKb(afterStat.size)})`,
    );
  }

  const savedPct = totalBefore > 0 ? ((1 - totalAfter / totalBefore) * 100).toFixed(1) : '0.0';
  console.log(
    `[portraits:optimize] Converted ${targets.length} portraits: ${formatKb(totalBefore)} -> ${formatKb(totalAfter)} (-${savedPct}%).`,
  );
}

async function sliceSheet(sheetPathArg, ids) {
  const sheetPath = resolve(process.cwd(), sheetPathArg);
  const meta = await sharp(sheetPath).metadata();
  if (!meta.width || !meta.height) {
    throw new Error(`Unable to read image dimensions for: ${sheetPath}`);
  }

  const halfW = Math.floor(meta.width / 2);
  const halfH = Math.floor(meta.height / 2);
  const quadrants = [
    { id: ids[0], left: 0, top: 0 },
    { id: ids[1], left: halfW, top: 0 },
    { id: ids[2], left: 0, top: halfH },
    { id: ids[3], left: halfW, top: halfH },
  ];

  console.log(`[portraits:slice] Slicing ${basename(sheetPath)} (${meta.width}x${meta.height}) into 4x ${TARGET_SIZE}x${TARGET_SIZE} .webp...`);
  for (const q of quadrants) {
    const cleanId = q.id.replace(/\.webp$/i, '');
    const dstPath = join(PORTRAITS_DIR, `${cleanId}.webp`);
    await sharp(sheetPath)
      .extract({ left: q.left, top: q.top, width: halfW, height: halfH })
      .resize(TARGET_SIZE, TARGET_SIZE, { fit: 'cover', position: 'centre' })
      .webp({ quality: WEBP_QUALITY, effort: 5 })
      .toFile(dstPath);
    const st = await stat(dstPath);
    console.log(`  ✓ ${cleanId}.webp (${formatKb(st.size)})`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--slice') {
    if (args.length < 6) {
      console.error('Usage: node scripts/optimize-portraits.mjs --slice <sheetPath> <tlId> <trId> <blId> <brId>');
      process.exit(1);
    }
    const [, sheetPath, tlId, trId, blId, brId] = args;
    await sliceSheet(sheetPath, [tlId, trId, blId, brId]);
    return;
  }

  await optimizeDirectory();
}

main().catch((err) => {
  console.error('[portraits:optimize] Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
