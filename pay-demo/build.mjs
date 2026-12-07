import {build} from 'esbuild';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
await build({
  absWorkingDir: root,
  entryPoints: ['src/main.js'],
  bundle: true,
  outfile: 'public/main.js',
  format: 'esm',
  platform: 'browser',
  target: ['chrome120'],
  external: ['/kaspa-sdk/*'],
  define: {'process.env.NODE_ENV': '"production"'},
  loader: {'.css': 'empty'},
  logLevel: 'info',
});
console.log('KaspaCell Pay demo compilado em pay-demo/public/main.js');
