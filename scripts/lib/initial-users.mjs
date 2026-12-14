import { randomBytes } from 'node:crypto';

export function initialAccounts(env) {
  const accounts = [
    {
      email: (env.INITIAL_ADMIN_EMAIL || 'administrador@equipos.example').trim().toLowerCase(),
      name: 'Administrador de equipos',
      role: 'admin',
    },
    {
      email: (env.INITIAL_USER_EMAIL || 'usuario@equipos.example').trim().toLowerCase(),
      name: 'Usuario de equipos',
      role: 'user',
    },
  ];
  if (accounts.some((a) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)))
    throw new Error('Los correos iniciales deben ser válidos.');
  if (accounts[0].email === accounts[1].email)
    throw new Error('Administrador y usuario deben tener correos diferentes.');
  return accounts;
}

// Se inyectan cliente y almacenamiento para comprobar fallos e idempotencia sin una cuenta alojada.
export async function provisionAccounts(client, accounts, record, previous = []) {
  const existing = [];
  for (let page = 1; ; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 100 });
    if (error)
      throw new Error(
        'No se pudieron consultar las cuentas. Revise la URL y la clave administrativa.',
      );
    existing.push(...data.users);
    if (data.users.length < 100) break;
  }
  const results = [];
  for (const account of accounts) {
    let user = existing.find((u) => u.email?.toLowerCase() === account.email);
    let saved = previous.find((p) => p.email === account.email);
    if (user && (!saved || saved.userId !== user.id)) {
      // No apropiarse ni cambiar permisos de una cuenta que ya existía antes del script.
      results.push({ email: account.email, status: 'existing', role: 'unchanged' });
      continue;
    }
    if (user && saved.status === 'ready') {
      results.push({ email: account.email, status: 'existing', role: 'unchanged' });
      continue;
    }
    if (!user) {
      const password = `Ua!7${randomBytes(24).toString('base64url')}`;
      // Guardar antes de crear: permite recuperar la contraseña si falla la conexión después.
      saved = { ...account, password, userId: null, status: 'pending' };
      await record(saved);
      const { data, error } = await client.auth.admin.createUser({
        email: account.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: account.name },
      });
      if (error)
        throw new Error(
          `No se pudo crear ${account.email}. Verifique el proyecto de Supabase; no se modificaron cuentas existentes.`,
        );
      user = data.user;
      saved = { ...saved, userId: user.id, status: 'created' };
      await record(saved);
    }
    const { data: updated, error } = await client
      .from('profiles')
      .update({ role: account.role })
      .eq('id', user.id)
      .select('id, role')
      .single();
    if (error || updated?.role !== account.role)
      throw new Error(
        `La cuenta ${account.email} existe, pero falta asignar su rol. Ejecute primero la migración y repita el comando.`,
      );
    saved = { ...saved, role: account.role, status: 'ready' };
    await record(saved);
    results.push({ email: account.email, role: account.role, status: 'ready' });
  }
  return results;
}
