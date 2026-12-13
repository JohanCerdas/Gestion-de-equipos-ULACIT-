import pg from 'pg';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
// Solo BD de pruebas con migración instalada. Dos conexiones reales, JWT simulado por sesión SQL.
// Los UUID deben corresponder a un administrador y dos usuarios ya creados en esa BD.
const { TEST_DATABASE_URL, TEST_ADMIN_ID, TEST_USER_ID, TEST_OTHER_ID } = process.env;
if (![TEST_DATABASE_URL, TEST_ADMIN_ID, TEST_USER_ID, TEST_OTHER_ID].every(Boolean)) {
  console.error(
    'Pendiente: defina TEST_DATABASE_URL, TEST_ADMIN_ID, TEST_USER_ID y TEST_OTHER_ID en una BD de pruebas.',
  );
  process.exit(1);
}
const owner = new pg.Client({ connectionString: TEST_DATABASE_URL });
const a = new pg.Client({ connectionString: TEST_DATABASE_URL });
const b = new pg.Client({ connectionString: TEST_DATABASE_URL });
let eq;
try {
  await Promise.all([owner.connect(), a.connect(), b.connect()]);
  await owner.query("select set_config('request.jwt.claim.sub',$1,false)", [TEST_ADMIN_ID]);
  eq = (
    await owner.query(
      "select public.save_equipment(null,$1,'Prueba concurrencia','Pruebas','Lab','','available') as id",
      ['TEST-' + randomUUID().slice(0, 8)],
    )
  ).rows[0].id;
  for (const [client, user] of [
    [a, TEST_USER_ID],
    [b, TEST_OTHER_ID],
  ]) {
    await client.query('set role authenticated');
    await client.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
    await client.query("set statement_timeout='15s'");
  }
  const start = new Date(Date.now() + 86400000).toISOString(),
    end = new Date(Date.now() + 90000000).toISOString();
  await a.query('begin');
  await a.query("select public.save_reservation(null,$1,$2,$3,'Concurrente A')", [eq, start, end]);
  // La segunda conexión disputa el mismo equipo mientras la primera mantiene su transacción.
  const second = b
    .query("select public.save_reservation(null,$1,$2,$3,'Concurrente B')", [eq, start, end])
    .then(
      () => null,
      (error) => error,
    );
  await a.query('commit');
  const conflict = await second;
  assert.equal(conflict?.code, '23P01');
  const count = (
    await owner.query('select count(*)::int as n from public.reservations where equipment_id=$1', [
      eq,
    ])
  ).rows[0].n;
  assert.equal(count, 1);
  console.log(
    '✓ Dos conexiones compiten: una reserva confirmada y otra rechazada por superposición.',
  );
} finally {
  await a.query('rollback').catch(() => {});
  if (eq) {
    await owner.query('delete from public.history where equipment_id=$1', [eq]);
    await owner.query('delete from public.reservations where equipment_id=$1', [eq]);
    await owner.query('delete from public.equipment where id=$1', [eq]);
  }
  await Promise.all([a.end(), b.end(), owner.end()]);
}
