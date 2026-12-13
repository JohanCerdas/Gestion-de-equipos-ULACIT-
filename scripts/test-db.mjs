import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

// PostgreSQL embebido real. Solo se simulan auth.users y auth.uid(), no las reglas de la aplicación.
const db = new PGlite({ extensions: { btree_gist } });
const A = '00000000-0000-4000-8000-000000000001',
  U = '00000000-0000-4000-8000-000000000002',
  V = '00000000-0000-4000-8000-000000000003';
let checks = 0;
const check = (value, message) => {
  assert.ok(value, message);
  checks++;
  console.log(`✓ ${message}`);
};
const reject = async (operation, message, pattern) => {
  await assert.rejects(operation, pattern);
  checks++;
  console.log(`✓ ${message}`);
};
const as = async (user, sql, params = [], role = 'authenticated') => {
  await db.exec(`set role ${role}`);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user || '']);
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec('reset role');
  }
};
try {
  await db.exec(`create role anon nologin; create role authenticated nologin;
    create schema auth; create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
    grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
  await db.exec(await readFile('supabase/migrations/202611030001_initial.sql', 'utf8'));
  await db.query(
    "insert into auth.users(id,email,raw_user_meta_data) values ($1,'admin@example.test','{}'),($2,'user@example.test','{\"role\":\"admin\"}'),($3,'other@example.test','{}')",
    [A, U, V],
  );
  await db.query("update public.profiles set role='admin' where id=$1", [A]);
  check(
    (await as(U, 'select * from public.profiles'))[0].role === 'user',
    'los metadatos no pueden asignar administrador',
  );
  check((await as(U, 'select * from public.profiles')).length === 1, 'RLS limita perfiles propios');
  check(
    (await as(A, 'select * from public.profiles')).length === 3,
    'administrador consulta perfiles',
  );
  await reject(
    () => as(U, "update public.profiles set role='admin' where id=$1", [U]),
    'bloquea escalamiento mediante UPDATE',
    /permission denied/,
  );
  await reject(
    () => as(U, "select public.set_user_role($1,'admin')", [U]),
    'bloquea escalamiento mediante RPC',
    /administrador/,
  );
  await reject(
    () => as(A, "select public.set_user_role($1,'user')", [A]),
    'administrador no puede cambiar su propio rol',
    /propio rol/,
  );
  await reject(
    () =>
      as(
        null,
        "select public.availability(now()+interval '1 day', now()+interval '2 days')",
        [],
        'anon',
      ),
    'anon no puede invocar RPC',
    /permission denied/,
  );
  await reject(
    () => as(null, 'select * from public.equipment', [], 'anon'),
    'anon no puede leer tablas',
    /permission denied/,
  );
  await reject(
    () => as(U, "select public.save_equipment(null,'X','Laptop','PC','Lab','','available')"),
    'usuario no puede registrar equipos',
    /administrador/,
  );
  const eq = (
    await as(A, "select public.save_equipment(null,'X','Laptop','PC','Lab','','available') as id")
  )[0].id;
  const eq2 = (
    await as(A, "select public.save_equipment(null,'Y','Cámara','AV','Lab','','available') as id")
  )[0].id;
  const start = new Date(Date.now() + 86400000).toISOString(),
    end = new Date(Date.now() + 90000000).toISOString(),
    next = new Date(Date.now() + 93600000).toISOString();
  const res = (
    await as(U, "select public.save_reservation(null,$1,$2,$3,'Clase') as id", [eq, start, end])
  )[0].id;
  check((await as(U, 'select * from public.reservations')).length === 1, 'crea reserva propia');
  check(
    (await as(V, 'select * from public.reservations')).length === 0,
    'RLS oculta reservas ajenas',
  );
  await reject(
    () => as(V, 'select public.cancel_reservation($1)', [res]),
    'impide cancelar reserva ajena',
    /permiso/,
  );
  await reject(
    () => as(V, "select public.save_reservation($1,$2,$3,$4,'Ajena')", [res, eq, start, end]),
    'impide editar reserva ajena',
    /permiso/,
  );
  await reject(
    () => as(V, "select public.save_reservation(null,$1,$2,$3,'Conflicto')", [eq, start, end]),
    'restricción de exclusión rechaza superposición',
    /reservado/,
  );
  const adjacent = (
    await as(V, "select public.save_reservation(null,$1,$2,$3,'Consecutiva') as id", [
      eq,
      end,
      next,
    ])
  )[0].id;
  check(Boolean(adjacent), 'permite reserva consecutiva [inicio,fin)');
  const slots = await as(V, 'select * from public.availability($1,$2)', [start, end]);
  check(
    slots.find((e) => e.equipment_id === eq).available === false,
    'disponibilidad considera reservas ajenas sin revelarlas',
  );
  check(
    Object.keys(slots[0]).sort().join(',') === 'available,equipment_id',
    'disponibilidad solo expone booleano e id de equipo',
  );
  await reject(
    () =>
      as(
        U,
        "select public.save_reservation(null,$1,now()-interval '2 days',now()-interval '1 day','Pasado')",
        [eq2],
      ),
    'rechaza nuevas reservas pasadas',
    /Periodo/,
  );
  await reject(
    () => as(U, "select public.save_reservation(null,$1,$2,$2,'Vacía')", [eq2, start]),
    'rechaza duración cero',
    /Periodo/,
  );
  await reject(
    () => as(U, "select public.save_reservation(null,$1,'infinity','infinity','Infinita')", [eq2]),
    'rechaza fechas infinitas',
    /Periodo/,
  );
  await reject(
    () =>
      as(
        U,
        "insert into public.reservations(equipment_id,user_id,starts_at,ends_at,purpose) values($1,$2,$3,$4,'Directa')",
        [eq2, U, start, end],
      ),
    'no permite INSERT directo que omita validaciones',
    /permission denied/,
  );
  await as(A, "select public.save_equipment($1,'Y','Cámara','AV','Lab','','maintenance')", [eq2]);
  await reject(
    () => as(U, "select public.save_reservation(null,$1,$2,$3,'Mantenimiento')", [eq2, start, end]),
    'impide reservar equipo en mantenimiento',
    /mantenimiento/,
  );
  await as(U, "select public.save_reservation($1,$2,$3,$4,'Editada')", [res, eq, start, end]);
  await as(U, 'select public.cancel_reservation($1)', [res]);
  check(
    (await as(U, 'select status from public.reservations where id=$1', [res]))[0].status ===
      'cancelled',
    'cancelación conserva la reserva',
  );
  check(
    (await as(U, "select * from public.history where action='Reserva cancelada'")).length === 1,
    'cancelación registra historial',
  );
  check(
    (await as(V, "select * from public.history where action='Reserva cancelada'")).length === 0,
    'RLS oculta historial ajeno',
  );
  await reject(
    () => as(U, "select public.deliver_loan($1,'Usuario')", [adjacent]),
    'usuario no puede entregar equipos',
    /administrador/,
  );
  await reject(
    () => as(A, "select public.deliver_loan($1,'Usuario')", [adjacent]),
    'no entrega fuera de horario',
    /horario/,
  );
  // Fixture: reserva ya iniciada, creada por SQL propietario para probar entrega sin esperar.
  const current = (
    await db.query(
      "insert into public.reservations(equipment_id,user_id,starts_at,ends_at,purpose) values($1,$2,now()-interval '1 hour',now()+interval '1 hour','En curso') returning id",
      [eq2, U],
    )
  ).rows[0].id;
  await reject(
    () => as(A, "select public.deliver_loan($1,'Andrea')", [current]),
    'no entrega equipo en mantenimiento',
    /mantenimiento/,
  );
  await as(A, "select public.save_equipment($1,'Y','Cámara','AV','Lab','','available')", [eq2]);
  const loan = (await as(A, "select public.deliver_loan($1,'Andrea') as id", [current]))[0].id;
  check(
    (await as(U, 'select * from public.loans')).length === 1 &&
      (await as(V, 'select * from public.loans')).length === 0,
    'RLS limita préstamos propios',
  );
  await reject(
    () => as(A, "select public.deliver_loan($1,'Andrea')", [current]),
    'no duplica entrega',
    /horario/,
  );
  await reject(
    () => as(U, "select public.save_reservation(null,$1,$2,$3,'Activo')", [eq2, start, end]),
    'préstamo activo bloquea nuevas reservas',
    /activo/,
  );
  await reject(
    () => as(A, "select public.save_equipment($1,'Y','Cámara','AV','Lab','','maintenance')", [eq2]),
    'no pone equipo prestado en mantenimiento antes de devolver',
    /devolución/,
  );
  await reject(
    () => as(U, "select public.return_loan($1,'good','')", [loan]),
    'usuario no puede registrar devoluciones',
    /administrador/,
  );
  await reject(
    () => as(A, "select public.return_loan($1,'damaged',$2)", [loan, 'x'.repeat(1001)]),
    'rechaza devolución inválida',
    /check constraint/,
  );
  check(
    (await as(U, 'select returned_at from public.loans where id=$1', [loan]))[0].returned_at ===
      null,
    'fallo revierte atómicamente la devolución',
  );
  await as(A, "select public.return_loan($1,'damaged','Lente')", [loan]);
  check(
    (await as(U, 'select status from public.equipment where id=$1', [eq2]))[0].status ===
      'maintenance',
    'devolución con daños activa mantenimiento',
  );
  check(
    (await as(U, 'select status from public.reservations where id=$1', [current]))[0].status ===
      'completed',
    'devolución completa la reserva',
  );
  await reject(
    () => as(A, "select public.return_loan($1,'good','')", [loan]),
    'rechaza devolución repetida',
    /ya fue/,
  );
  await as(A, "select public.set_user_role($1,'admin')", [V]);
  check(
    (await as(V, 'select public.is_admin() as admin'))[0].admin,
    'administrador puede asignar rol a otra cuenta',
  );
  await as(A, "select public.set_user_role($1,'user')", [V]);
  check(
    !(await as(V, 'select public.is_admin() as admin'))[0].admin,
    'revocación de rol tiene efecto inmediato en BD',
  );
  check(
    (await as(A, 'select * from public.history')).length > 8,
    'operaciones administrativas y de usuario quedan auditadas',
  );
  console.log(
    `\n${checks} comprobaciones SQL correctas. Auth simulado; no prueba red, tokens ni concurrencia entre conexiones.`,
  );
} finally {
  await db.close();
}
