import { build } from 'esbuild';
import { mkdir, copyFile, readFile, writeFile, cp, rm } from 'node:fs/promises';
const testDemo = process.argv.includes('--test-demo');
const output = testDemo ? '.test-dist' : 'dist/campus';
await mkdir(output, { recursive: true });
// El portal local no utiliza configuración de servicios externos. Conservar la fuente privada.
await rm(`${output}/config.local.js`, { force: true });
await build({
  entryPoints: ['src/campus/portal.js'],
  bundle: true,
  format: 'esm',
  outfile: `${output}/app.js`,
  minify: true,
  target: ['es2022'],
});
await copyFile('src/styles.css', `${output}/styles.css`);
await copyFile('src/campus.css', `${output}/campus.css`);
await copyFile('src/qa-polish.css', `${output}/qa-polish.css`);
await copyFile('src/institutional.css', `${output}/institutional.css`);
let html = await readFile('campus.html', 'utf8');
await writeFile(
  `${output}/index.html`,
  html
    .replace('./src/campus/portal.js', './app.js')
    .replace('./src/styles.css', './styles.css')
    .replace('./src/campus.css', './campus.css')
    .replace('./src/qa-polish.css', './qa-polish.css')
    .replace('./src/institutional.css', './institutional.css'),
);
await cp('assets', `${output}/assets`, { recursive: true });
console.log(
  `Portal local generado en ${output}/. Datos persistentes en este navegador; sin conexión al backend.`,
);
