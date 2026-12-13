import { loginView } from '../../src/modules/auth.js';
import { initialAccounts, provisionAccounts } from '../../scripts/lib/initial-users.mjs';
import { jest } from '@jest/globals';

test('acceso normal solo ofrece credenciales, sin accesos demo ni selección de permisos', () => {
  const html = loginView(true, '<span>ULACIT</span>');
  expect(html).toContain('name="email"');
  expect(html).toContain('name="password"');
  expect(html).toContain('Administrador');
  expect(html).toContain('Usuario');
  expect(html).not.toContain('data-demo');
  expect(html).not.toContain('<select');
  expect(html).not.toContain('administrador@equipos.example');
});
test('sin configurar no permite enviar credenciales', () => {
  const html = loginView(false, 'ULACIT');
  expect(html).toContain('pendiente de activar');
  expect(html).toContain('type="submit" disabled');
  expect(html).not.toContain('data-demo');
});
test('valida dos cuentas diferentes y conserva los dos roles', () => {
  expect(initialAccounts({}).map((a) => a.role)).toEqual(['admin', 'user']);
  expect(() =>
    initialAccounts({ INITIAL_ADMIN_EMAIL: 'a@b.test', INITIAL_USER_EMAIL: 'a@b.test' }),
  ).toThrow('diferentes');
});
function mockClient(existing = [], failRole = false) {
  const users = [...existing];
  let next = 0;
  const admin = {
    listUsers: jest.fn(async () => ({ data: { users }, error: null })),
    createUser: jest.fn(async (options) => {
      const user = { id: `id-${++next}`, email: options.email };
      users.push(user);
      return { data: { user }, error: null };
    }),
  };
  const assignments = [];
  return {
    auth: { admin },
    assignments,
    from: () => ({
      update: (values) => ({
        eq: (_, id) => ({
          select: () => ({
            single: async () => {
              if (failRole) return { error: { message: 'fallo' } };
              assignments.push({ id, role: values.role });
              return { data: { id, role: values.role }, error: null };
            },
          }),
        }),
      }),
    }),
  };
}
test('provisiona ambos roles con claves diferentes y confirmación de correo', async () => {
  const client = mockClient();
  const saved = [];
  const rows = await provisionAccounts(client, initialAccounts({}), async (a) =>
    saved.push({ ...a }),
  );
  expect(rows.map((r) => r.role)).toEqual(['admin', 'user']);
  const created = client.auth.admin.createUser.mock.calls.map(([v]) => v);
  expect(created.every((v) => v.email_confirm && v.password.length >= 24)).toBe(true);
  expect(created[0].password).not.toBe(created[1].password);
  expect(created[0].user_metadata).not.toHaveProperty('role');
  expect(saved.filter((r) => r.status === 'ready')).toHaveLength(2);
});
test('no modifica contraseña o permisos de una cuenta preexistente', async () => {
  const accounts = initialAccounts({});
  const client = mockClient(accounts.map((a, i) => ({ id: `existing-${i}`, email: a.email })));
  const rows = await provisionAccounts(client, accounts, async () => {});
  expect(rows.every((r) => r.status === 'existing')).toBe(true);
  expect(client.auth.admin.createUser).not.toHaveBeenCalled();
  expect(client.assignments).toEqual([]);
});
test('un fallo de roles conserva credenciales y permite completar sin recrear', async () => {
  const account = initialAccounts({})[0];
  const saved = [];
  const record = async (a) => {
    const i = saved.findIndex((v) => v.email === a.email);
    if (i < 0) saved.push(a);
    else saved[i] = a;
  };
  const failing = mockClient([], true);
  await expect(provisionAccounts(failing, [account], record)).rejects.toThrow('falta asignar');
  expect(saved[0].password).toBeTruthy();
  expect(saved[0].userId).toBe('id-1');
  const next = mockClient([{ id: 'id-1', email: account.email }]);
  await provisionAccounts(next, [account], record, saved);
  expect(next.auth.admin.createUser).not.toHaveBeenCalled();
  expect(saved[0].status).toBe('ready');
  const again = mockClient([{ id: 'id-1', email: account.email }]);
  await provisionAccounts(again, [account], record, saved);
  expect(again.assignments).toEqual([]);
});
