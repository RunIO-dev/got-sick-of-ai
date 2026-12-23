#!/usr/bin/env node
// Builds dist/chrome and dist/firefox from src/, and a .zip of each for the stores.
// Usage: node scripts/build.mjs [chrome|firefox]   (no argument: both)
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const dist = join(root, 'dist');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const base = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8'));

if (base.version !== pkg.version) {
  console.error(`Version mismatch: src/manifest.json has ${base.version}, package.json has ${pkg.version}.`);
  process.exit(1);
}

const variants = {
  chrome: (m) => ({ ...m, minimum_chrome_version: '111' }),
  firefox: (m) => ({
    ...m,
    browser_specific_settings: {
      gecko: {
        id: 'got-sick-of-ai@runio.dev',
        strict_min_version: '140.0',
        data_collection_permissions: { required: ['none'] },
      },
      // No gecko_android on purpose: with it, AMO lists the add-on for Android
      // and the checkbox cannot be unticked. AMO then warns that Android 140
      // lacks data_collection_permissions (142+); harmless while desktop only.
    },
  }),
};

const wanted = process.argv[2] ? [process.argv[2]] : Object.keys(variants);
for (const name of wanted) {
  if (!variants[name]) {
    console.error(`Unknown target "${name}". Use: ${Object.keys(variants).join(', ')}`);
    process.exit(1);
  }
  const out = join(dist, name);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(src, out, { recursive: true });
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(variants[name](base), null, 2)}\n`);

  const zip = join(dist, `got-sick-of-ai-${name}-${pkg.version}.zip`);
  rmSync(zip, { force: true });
  try {
    execFileSync('zip', ['-qr', '-X', zip, '.'], { cwd: out });
    console.log(`built ${out} and ${zip}`);
  } catch {
    console.log(`built ${out} (no "zip" command found, so no .zip)`);
  }
}

if (!existsSync(join(src, 'icons', 'icon-128.png'))) {
  console.warn('Icons are missing: run scripts/make-icons.sh');
}
