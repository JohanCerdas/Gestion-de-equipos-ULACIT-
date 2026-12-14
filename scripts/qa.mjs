import { spawnSync } from 'node:child_process';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { platform, arch } from 'node:os';

await mkdir('reports', { recursive: true });
for (const path of [
  'reports/unit-results.json',
  'reports/playwright-results.json',
  'reports/coverage/coverage-summary.json',
])
  await rm(path, { force: true });
const started = new Date();
const steps = [];
const commands = [
  ['Build local', ['scripts/build-all.mjs']],
  [
    'Jest y cobertura',
    [
      '--experimental-vm-modules',
      'node_modules/jest/bin/jest.js',
      '--runInBand',
      '--coverage',
      '--json',
      '--outputFile=reports/unit-results.json',
    ],
  ],
  ['Playwright funcional y accesibilidad', ['node_modules/@playwright/test/cli.js', 'test']],
];
for (const [name, args] of commands) {
  console.log(`\n${name}`);
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env });
  steps.push({ name, code: result.status ?? 1, error: result.error?.message });
}
const readJSON = async (path) => {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch {
    return null;
  }
};
const unit = await readJSON('reports/unit-results.json'),
  coverage = await readJSON('reports/coverage/coverage-summary.json'),
  browser = await readJSON('reports/playwright-results.json');
const success = steps.every((s) => s.code === 0);
const report = {
  startedAt: started.toISOString(),
  finishedAt: new Date().toISOString(),
  dateCostaRica: new Intl.DateTimeFormat('es-CR', {
    timeZone: 'America/Costa_Rica',
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(started),
  environment: { node: process.version, platform: platform(), arch: arch() },
  success,
  steps,
  unit: unit
    ? {
        passed: unit.numPassedTests,
        failed: unit.numFailedTests,
        pending: unit.numPendingTests,
        suites: unit.numTotalTestSuites,
      }
    : null,
  browser: browser?.stats ?? null,
  coverage: coverage?.total ?? null,
  scope:
    'Panel original y portal del campus. Cobertura de dominio, rules, store, storage y routes. No valida Supabase, usuarios remotos, Safari real ni accesibilidad manual completa.',
};
await writeFile('reports/qa-summary.json', JSON.stringify(report, null, 2) + '\n');
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
await writeFile(
  'reports/index.html',
  `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QA · Recursos del campus</title><style>body{font:16px/1.7 system-ui;max-width:900px;margin:48px auto;padding:0 24px;color:#301943}h1{color:#542373}table{border-collapse:collapse;width:100%}td,th{text-align:left;border-bottom:1px solid #ddd;padding:10px}a{color:#672a96}code{background:#f3edf7;padding:2px 5px}.result{padding:16px;background:${success ? '#e7f3ec' : '#fbe9ec'}}small{color:#62596a}</style><h1>Informe de QA · ULACIT</h1><p>${esc(report.dateCostaRica)}</p><p class="result"><strong>${success ? 'Verificación automatizada aprobada' : 'Verificación con fallos: revisar evidencia'}</strong></p><table><thead><tr><th>Comprobación</th><th>Resultado</th></tr></thead><tbody>${steps.map((s) => `<tr><td>${esc(s.name)}</td><td>${s.code === 0 ? 'Correcto' : `Error (${s.code})`}</td></tr>`).join('')}</tbody></table><p>Jest: ${unit?.numPassedTests ?? 'sin resultado'} correctas, ${unit?.numFailedTests ?? '—'} fallidas.</p><p>Navegador: ${browser?.stats?.expected ?? 'sin resultado'} correctas, ${browser?.stats?.unexpected ?? '—'} fallidas, ${browser?.stats?.skipped ?? '—'} omitidas.</p><p>Cobertura del núcleo: líneas ${coverage?.total?.lines?.pct ?? '—'} %, ramas ${coverage?.total?.branches?.pct ?? '—'} %.</p><ul><li><a href="coverage/index.html">Cobertura detallada del núcleo</a></li><li><a href="playwright/index.html">Evidencias y pruebas de navegador</a></li><li><a href="qa-summary.json">Resumen JSON</a></li></ul><p><small>${esc(report.scope)}</small></p><p><small>${esc(process.version)} · ${esc(platform())} ${esc(arch())}. Repetir con <code>npm run qa</code>. Accesibilidad automática complementada por la lista manual de docs/QA.md.</small></p></html>`,
);
console.log(`\n${success ? 'QA correcta' : 'QA con fallos'}. Informe: reports/index.html`);
process.exitCode = success ? 0 : 1;
