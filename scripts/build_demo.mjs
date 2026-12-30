#!/usr/bin/env node
/**
 * Bundles the React + motion/react Kingfoodmart Chặng 2 landing page
 * from src/demo/kingfoodmart/main.tsx -> public/demo/kingfoodmart/app.bundle.js
 * using the workspace's installed esbuild binary (zero Vite overhead).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const ENTRY = path.join(ROOT, 'src', 'demo', 'kingfoodmart', 'main.tsx');
const OUTFILE = path.join(ROOT, 'public', 'demo', 'kingfoodmart', 'app.bundle.js');

async function main() {
  const start = Date.now();
  await esbuild.build({
    entryPoints: [ENTRY],
    outfile: OUTFILE,
    bundle: true,
    format: 'esm',
    minify: true,
    sourcemap: false,
    target: ['es2020', 'safari15'],
    jsx: 'automatic',
    platform: 'browser',
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    logLevel: 'info',
  });

  const stat = fs.statSync(OUTFILE);
  const elapsed = Date.now() - start;
  console.log(
    `Built ${path.relative(ROOT, OUTFILE)} (${(stat.size / 1024).toFixed(1)} KB) in ${elapsed}ms`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
