// Build = copy the static app to dist/ (no bundler, no runtime dependencies).
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

await fs.rm(dist, {recursive: true, force: true});
await fs.mkdir(dist, {recursive: true});

for (const file of ['index.html', 'app.js', 'app.css']) await fs.copyFile(path.join(root, file), path.join(dist, file));
await fs.cp(path.join(root, 'js'), path.join(dist, 'js'), {recursive: true});
await fs.cp(path.join(root, 'public'), dist, {recursive: true});
await fs.mkdir(path.join(dist, 'sdk'), {recursive: true});
for (const file of ['kaspa.js', 'kaspa_bg.wasm', 'LICENSE']) await fs.copyFile(path.join(root, 'vendor', 'kaspa-web', file), path.join(dist, 'sdk', file));

const files = [];
async function walk(directory) {
  for (const entry of await fs.readdir(directory, {withFileTypes: true})) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(full); else files.push(path.relative(dist, full));
  }
}
await walk(dist);
const total = (await Promise.all(files.map(async (file) => (await fs.stat(path.join(dist, file))).size))).reduce((sum, size) => sum + size, 0);
console.log(`dist/: ${files.length} files, ${(total / 1024 / 1024).toFixed(1)} MB`);
