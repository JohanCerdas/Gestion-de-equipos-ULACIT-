import { createCampusStore } from '../../src/campus/store.js';
import {
  today,
  addDays,
  dateFromInstant,
  validateDates,
  activeCount,
} from '../../src/campus/rules.js';
const memory = () => {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
};
async function setup() {
  const storage = memory(),
    api = createCampusStore(storage, memory());
  await api.init();
  await api.signIn('UL-2026-0001', 'Usuario2026!');
  return { api, storage };
}
const input = (resource_id, days = 7, extra = {}) => ({
  resource_id,
  start: addDays(days),
  end: addDays(days),
  purpose: 'Proyecto académico de prueba',
  ...extra,
});
test('fechas de día completo: acepta un día y rechaza pasado, inversión y fechas inexistentes', () => {
  expect(dateFromInstant('2030-01-02T02:00:00Z')).toBe('2030-01-01');
  expect(() => validateDates(today(), today())).not.toThrow();
  expect(() => validateDates(addDays(-1), today())).toThrow('pasado');
  expect(() => validateDates(addDays(2), addDays(1))).toThrow('anterior');
  expect(() => validateDates('2030-02-30', '2030-03-01')).toThrow('válidas');
});
test('carnet y contraseña, aislamiento de datos y persistencia después de recargar', async () => {
  const { api, storage } = await setup();
  await expect(api.signIn('UL-2026-0001', 'incorrecta')).rejects.toThrow('incorrectos');
  const data = api.load();
  expect(data.profiles).toHaveLength(1);
  expect(data.requests.every((r) => r.user_id === data.profile.id)).toBe(true);
  const id = await api.saveRequest(input('parking-01', 8, { plate: 'ABC123' }));
  const reload = createCampusStore(storage, memory());
  await reload.init();
  await reload.signIn('UL-2026-0001', 'Usuario2026!');
  expect(reload.load().requests.some((r) => r.id === id)).toBe(true);
  expect(reload.load().profile).not.toHaveProperty('hash');
});
test('máximo cinco solicitudes activas y cancelación conserva historia y libera un cupo', async () => {
  const { api } = await setup();
  const id = await api.saveRequest(input('charger-01'));
  await api.saveRequest(input('class-01', 8, { attendees: 20 }));
  expect(activeCount({ requests: api.load().requests }, 'local-user')).toBe(5);
  await expect(api.saveRequest(input('laptop-02'))).rejects.toThrow('5 solicitudes');
  await api.cancel(id);
  await api.saveRequest(input('laptop-02'));
  expect(api.load().requests.find((r) => r.id === id).status).toBe('cancelled');
  expect(
    api.load().history.some((h) => h.request_id === id && h.action === 'Solicitud cancelada'),
  ).toBe(true);
});
test('propuesta administrativa requiere aceptación del usuario y actualiza las fechas', async () => {
  const { api } = await setup();
  await api.signIn('UL-ADM-0001', 'Admin2026!');
  await api.review('request-003', 'propose', {
    start: addDays(8),
    end: addDays(8),
    note: 'Sala disponible en esta otra fecha.',
  });
  expect(api.load().requests.find((r) => r.id === 'request-003').status).toBe('proposed');
  await api.signIn('UL-2026-0001', 'Usuario2026!');
  await api.answerProposal('request-003', true);
  const row = api.load().requests.find((r) => r.id === 'request-003');
  expect(row.status).toBe('approved');
  expect(row.start).toBe(addDays(8));
});
test('no aceptar propuesta devuelve la solicitud a pendiente', async () => {
  const { api } = await setup();
  await api.signIn('UL-ADM-0001', 'Admin2026!');
  await api.review('request-003', 'propose', {
    start: addDays(9),
    end: addDays(9),
    note: 'Otra opción disponible.',
  });
  await api.signIn('UL-2026-0001', 'Usuario2026!');
  await api.answerProposal('request-003', false);
  expect(api.load().requests.find((r) => r.id === 'request-003').status).toBe('pending');
});
test('revalida disponibilidad: solo una de dos solicitudes del mismo recurso se aprueba', async () => {
  const { api } = await setup();
  const first = await api.saveRequest(input('charger-01', 9));
  await api.signIn('UL-ADM-0001', 'Admin2026!');
  const other = await api.createUser({
    name: 'Otra persona',
    email: 'otra@example.test',
    password: 'Password123!',
  });
  await api.signIn(other.carnet, 'Password123!');
  const second = await api.saveRequest(input('charger-01', 9));
  await api.signIn('UL-ADM-0001', 'Admin2026!');
  await api.review(first, 'approve');
  await expect(api.review(second, 'approve')).rejects.toThrow('disponibilidad');
  expect(api.load().requests.find((r) => r.id === second).status).toBe('pending');
});
test('usuario no administra, carnet único y deshabilitación impide acceder', async () => {
  const { api } = await setup();
  await expect(api.review('request-003', 'approve')).rejects.toThrow('administrador');
  await expect(api.saveResource({})).rejects.toThrow('administrador');
  await api.signIn('UL-ADM-0001', 'Admin2026!');
  const a = await api.createUser({
      name: 'Ana',
      email: 'ana@example.test',
      password: 'Password123!',
    }),
    b = await api.createUser({
      name: 'Luis',
      email: 'luis@example.test',
      password: 'Password123!',
    });
  expect(a.carnet).not.toBe(b.carnet);
  expect(a.carnet).not.toBe('UL-2026-0001');
  await api.setUserActive(a.id, false);
  await expect(api.signIn(a.carnet, 'Password123!')).rejects.toThrow('inactiva');
});
test('eventos y parqueos validan nombre, aforo, placa y motivo', async () => {
  const { api } = await setup();
  await expect(
    api.saveRequest(input('event-01', 8, { attendees: 150, title: 'Actividad' })),
  ).rejects.toThrow('100');
  await expect(api.saveRequest(input('event-01', 8, { attendees: 10 }))).rejects.toThrow(
    'Nombre del evento',
  );
  await expect(api.saveRequest(input('parking-01', 8))).rejects.toThrow('Placa');
  await expect(
    api.saveRequest(input('parking-01', 8, { plate: 'ABC123', purpose: 'Urgente' })),
  ).rejects.toThrow('emergencia');
  await api.saveRequest(input('event-01', 8, { attendees: 80, title: 'Feria de proyectos' }));
  expect(api.load().requests.some((r) => r.title === 'Feria de proyectos')).toBe(true);
});
test('entrega, devolución con daños, doble devolución y mantenimiento', async () => {
  const { api } = await setup();
  const id = await api.saveRequest(input('laptop-02', 0));
  await api.signIn('UL-ADM-0001', 'Admin2026!');
  await api.review(id, 'approve');
  await api.deliver(id, 'Fabricio Sánchez');
  await expect(api.deliver(id, 'Fabricio Sánchez')).rejects.toThrow();
  const before = api.load();
  await expect(api.finish(id, 'damaged', '   ')).rejects.toThrow('Descripción del daño');
  expect(api.load()).toEqual(before);
  await api.finish(id, 'damaged', 'Carcasa dañada');
  await expect(api.finish(id, 'good')).rejects.toThrow();
  expect(api.load().resources.find((r) => r.id === 'laptop-02').status).toBe('maintenance');
  await api.signIn('UL-2026-0001', 'Usuario2026!');
  await expect(api.saveRequest(input('laptop-02', 4))).rejects.toThrow('mantenimiento');
});
test('rechazo conserva mensaje y libera el cupo; usuario no puede ver solicitud ajena', async () => {
  const { api } = await setup();
  await api.signIn('UL-ADM-0001', 'Admin2026!');
  await api.review('request-003', 'reject', { note: 'No se autoriza esta actividad.' });
  const other = await api.createUser({
    name: 'Ana',
    email: 'ana@example.test',
    password: 'Password123!',
  });
  await api.signIn(other.carnet, 'Password123!');
  expect(api.load().requests).toHaveLength(0);
  await expect(api.cancel('request-001')).rejects.toThrow('permiso');
  await api.signIn('UL-2026-0001', 'Usuario2026!');
  expect(api.load().requests.find((r) => r.id === 'request-003').note).toContain('No se autoriza');
  expect(activeCount({ requests: api.load().requests }, 'local-user')).toBe(2);
});
