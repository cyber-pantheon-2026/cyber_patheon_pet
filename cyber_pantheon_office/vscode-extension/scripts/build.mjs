import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const extRoot = path.resolve(__dirname, '..');
const distDir = path.join(extRoot, 'dist');
const mediaDir = path.join(extRoot, 'media');
const buildTests = process.argv.includes('--test');

fs.mkdirSync(distDir, { recursive: true });
fs.mkdirSync(mediaDir, { recursive: true });

// 1. Bundle VS Code extension host entry point -> dist/extension.js
await esbuild.build({
  entryPoints: [path.join(extRoot, 'src', 'extension.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  outfile: path.join(distDir, 'extension.js'),
  external: ['vscode', 'node:sqlite'],
  sourcemap: false,
  minify: false,
  logLevel: 'info',
});

// 2. Copy sql.js WASM binary into dist/sql-wasm.wasm so .vsix needs zero node_modules
const wasmSrc = path.join(extRoot, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const wasmDst = path.join(distDir, 'sql-wasm.wasm');
if (!fs.existsSync(wasmSrc)) {
  throw new Error(`Missing sql.js wasm at ${wasmSrc}. Run npm install first.`);
}
fs.copyFileSync(wasmSrc, wasmDst);
console.log(`[build] Copied ${path.relative(extRoot, wasmDst)} (${fs.statSync(wasmDst).size} bytes)`);

// 3. Copy compiled single-file Pixel Office UI bundle if present in ../dist/app.html
const parentAppHtml = path.resolve(extRoot, '..', 'dist', 'app.html');
const mediaAppHtml = path.join(mediaDir, 'app.html');
if (fs.existsSync(parentAppHtml)) {
  fs.copyFileSync(parentAppHtml, mediaAppHtml);
  console.log(`[build] Copied media/app.html (${fs.statSync(mediaAppHtml).size} bytes)`);
} else if (fs.existsSync(mediaAppHtml)) {
  console.log(`[build] Keeping existing media/app.html (${fs.statSync(mediaAppHtml).size} bytes)`);
} else {
  console.warn('[build] Warning: ../dist/app.html not found; build ../ui first before packaging .vsix.');
}

// 4. Optional: build unit tests -> dist-test/collector.test.js
if (buildTests) {
  const distTestDir = path.join(extRoot, 'dist-test');
  fs.mkdirSync(distTestDir, { recursive: true });
  await esbuild.build({
    entryPoints: [path.join(extRoot, 'src', 'test', 'collector.test.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node18',
    outfile: path.join(distTestDir, 'collector.test.js'),
    external: ['vscode', 'node:sqlite'],
    sourcemap: false,
    logLevel: 'info',
  });
  // Also make sql-wasm.wasm available right next to dist-test/collector.test.js
  fs.copyFileSync(wasmSrc, path.join(distTestDir, 'sql-wasm.wasm'));
  console.log('[build] Built dist-test/collector.test.js');
}
