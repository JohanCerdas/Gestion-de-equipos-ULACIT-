import { createClient } from '@supabase/supabase-js';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { initialAccounts, provisionAccounts } from './lib/initial-users.mjs';

async function main() {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || url.includes('SU-PROYECTO') || key.includes('SU-CLAVE'))
    throw new Error(
      'Complete SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en .env.setup. Consulte docs/ACTIVACION.md.',
    );
  const project = new URL(url);
  if (project.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(project.hostname))
    throw new Error('La URL de Supabase debe utilizar HTTPS.');
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Comprobar migración antes de crear usuarios.
  const { error } = await client.from('profiles').select('id').limit(1);
  if (error)
    throw new Error(
      'No se pudo acceder a profiles. Ejecute la migración SQL y verifique la clave administrativa.',
    );
  await mkdir('.setup', { recursive: true });
  const filename = `.setup/accounts-${project.hostname.replace(/[^a-zA-Z0-9.-]/g, '_')}.json`;
  let saved = [];
  try {
    saved = JSON.parse(await readFile(filename, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT')
      throw new Error(
        'No se pudo leer el archivo de cuentas. Se detuvo para conservar las credenciales anteriores.',
        { cause: error },
      );
  }
  if (!Array.isArray(saved)) throw new Error('El archivo local de cuentas no es válido.');
  const record = async (account) => {
    const index = saved.findIndex((a) => a.email === account.email);
    if (index === -1) saved.push(account);
    else saved[index] = account;
    await writeFile(filename + '.tmp', JSON.stringify(saved, null, 2) + '\n', { mode: 0o600 });
    await rename(filename + '.tmp', filename);
  };
  const results = await provisionAccounts(client, initialAccounts(process.env), record, saved);
  for (const row of results)
    console.log(
      `${row.email}: ${row.status === 'ready' ? `cuenta lista (${row.role})` : 'ya existía; se conservaron contraseña y rol'}`,
    );
  console.log(
    `Las contraseñas generadas se encuentran en ${filename}. No se imprimen ni se copian al sitio web.`,
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
