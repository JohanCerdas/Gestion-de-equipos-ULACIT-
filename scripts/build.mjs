import { build } from 'esbuild';
import { mkdir, copyFile, readFile, writeFile, cp } from 'node:fs/promises';
const testDemo = process.argv.includes('--test-demo');
const output = testDemo ? '.test-dist' : 'dist';
await mkdir(output, { recursive: true });
await build({ entryPoints: ['src/campus/portal.js'], bundle: true, format: 'esm', outfile: `${output}/app.js`, minify: true, target: ['es2022'] });
await copyFile('src/styles.css', `${output}/styles.css`);
await copyFile('src/campus.css', `${output}/campus.css`);
let html = await readFile('index.html', 'utf8');
await writeFile(`${output}/index.html`, html.replace('./src/campus/portal.js', './app.js').replace('./src/styles.css', './styles.css').replace('./src/campus.css', './campus.css'));
try { await copyFile('config.local.js', `${output}/config.local.js`); }
catch { await writeFile(`${output}/config.local.js`, 'window.ULACIT_CONFIG = {};\n'); }
await cp('assets', `${output}/assets`, { recursive: true });
console.log(`Portal local generado en ${output}/. Datos persistentes en este navegador; sin conexión al backend.`);
