import { createCampusStore, STORAGE_KEY } from '../../src/campus/store.js';
import {
  addDays,
  today,
  validateDates,
  intersects,
  validateDetails,
} from '../../src/campus/rules.js';
import { parseState, readStored, writeStored } from '../../src/campus/storage.js';
import { resolveRoute } from '../../src/campus/routes.js';

function memory() {
  const values = new Map();
  return {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
}
async function setup(role = 'user') {
  const storage = memory(),
    session = memory(),
    api = createCampusStore(storage, session);
  await api.init();
  await api.signIn(
    role === 'admin' ? 'UL-ADM-0001' : 'UL-2026-0001',
    role === 'admin' ? 'Admin2026!' : 'Usuario2026!',
  );
  return { api, storage, session };
}
const request = (id = 'charger-01', days = 10) => ({
  resource_id: id,
  start: addDays(days),
  end: addDays(days),
  purpose: 'Actividad académica para QA',
});

describe('QA-FE fechas: particiones y valores límite', () => {
  test.each([
    '',
    '2026-02-30',
    '2026-13-01',
    '2026-01-00',
    '2026-1-1',
    'texto',
    '2026-01-01T10:00',
  ])('QA-FE-01 fecha inválida %s', (value) =>
    expect(() => validateDates(value, '2099-01-01')).toThrow(),
  );
  test('QA-FE-02 años bisiestos e inclusión del último día', () => {
    expect(() => validateDates('2028-02-29', '2028-02-29', '2028-02-28')).not.toThrow();
    expect(() => validateDates('2027-02-29', '2027-03-01', '2027-02-28')).toThrow();
    expect(
      intersects(
        { start: '2030-01-01', end: '2030-01-02' },
        { start: '2030-01-02', end: '2030-01-03' },
      ),
    ).toBe(true);
    expect(
      intersects(
        { start: '2030-01-01', end: '2030-01-02' },
        { start: '2030-01-03', end: '2030-01-04' },
      ),
    ).toBe(false);
  });
  test.each([0, -1, 1.5, 101])('QA-AF-01 aforo no válido %s', (attendees) =>
    expect(() =>
      validateDetails(
        { category: 'events', capacity: 100 },
        { purpose: 'Actividad', title: 'Evento', attendees },
      ),
    ).toThrow(),
  );
  test.each([1, 100])('QA-AF-02 límites de aforo válidos %s', (attendees) =>
    expect(
      validateDetails(
        { category: 'events', capacity: 100 },
        { purpose: 'Actividad', title: 'Evento', attendees },
      ).attendees,
    ).toBe(attendees),
  );
});
describe('QA-ES transiciones y permisos locales', () => {
  test('una reserva de día completo no finaliza durante su último día', async () => {
    const { api, storage } = await setup('admin');
    const state = JSON.parse(storage.getItem(STORAGE_KEY));
    const row = state.requests.find((r) => r.id === 'request-003');
    row.start = today();
    row.end = today();
    row.status = 'approved';
    row.type = 'reservation';
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    const before = storage.getItem(STORAGE_KEY);
    await expect(api.finish(row.id)).rejects.toThrow('reserva debe haber finalizado');
    expect(storage.getItem(STORAGE_KEY)).toBe(before);
    row.start = addDays(-1);
    row.end = addDays(-1);
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    await api.finish(row.id);
    expect(api.load().requests.find((r) => r.id === row.id).status).toBe('completed');
  });
  test('QA-ES-01 editar conserva cupo y una aprobada vuelve a revisión', async () => {
    const { api } = await setup();
    const id = await api.saveRequest(request());
    await api.saveRequest({ ...request(), id, purpose: 'Motivo actualizado' });
    expect(api.load().requests.filter((r) => r.id === id)).toHaveLength(1);
    await api.signIn('UL-ADM-0001', 'Admin2026!');
    await api.review(id, 'approve');
    const n = api.load().history.length;
    await expect(api.review(id, 'approve')).rejects.toThrow('ya está aprobada');
    expect(api.load().history).toHaveLength(n);
    await api.signIn('UL-2026-0001', 'Usuario2026!');
    await expect(api.saveRequest({ ...request(), id, start: addDays(-1) })).rejects.toThrow(
      'pasado',
    );
    expect(api.load().requests.find((r) => r.id === id).status).toBe('approved');
    await api.saveRequest({ ...request(), id });
    expect(api.load().requests.find((r) => r.id === id).status).toBe('pending');
    expect(api.load().requests.filter((r) => r.id === id)).toHaveLength(1);
  });
  test('QA-ES-02 propuesta deja de estar disponible antes de aceptarse', async () => {
    const { api } = await setup('admin');
    await api.review('request-003', 'propose', {
      start: addDays(10),
      end: addDays(10),
      note: 'Otra fecha disponible',
    });
    const other = await api.createUser({
      name: 'Otra persona',
      email: 'otra@qa.test',
      password: 'Password123!',
    });
    await api.signIn(other.carnet, 'Password123!');
    const id = await api.saveRequest({ ...request('room-01'), attendees: 2 });
    await api.signIn('UL-ADM-0001', 'Admin2026!');
    await api.review(id, 'approve');
    await api.signIn('UL-2026-0001', 'Usuario2026!');
    await expect(api.answerProposal('request-003', true)).rejects.toThrow('ya no está disponible');
    expect(api.load().requests.find((r) => r.id === 'request-003').status).toBe('proposed');
  });
  test('QA-US-01 carnet deshabilitado: impide aprobar, proponer y entregar; permite devolver o denegar', async () => {
    const { api } = await setup('admin');
    await api.setUserActive('local-user', false);
    await expect(api.review('request-003', 'approve')).rejects.toThrow('deshabilitado');
    await expect(
      api.review('request-003', 'propose', {
        start: addDays(9),
        end: addDays(9),
        note: 'Alternativa',
      }),
    ).rejects.toThrow('deshabilitado');
    await expect(api.deliver('request-001', 'Fabricio')).rejects.toThrow('deshabilitado');
    await api.finish('request-002', 'good');
    await api.review('request-003', 'reject', { note: 'Carnet inactivo' });
    expect(api.load().requests.find((r) => r.id === 'request-003').status).toBe('rejected');
  });
  test('QA-US-02 sesión invalidada al deshabilitar y reactivación sin cambiar carnet', async () => {
    const { api, storage, session } = await setup();
    const admin = createCampusStore(storage, memory());
    await admin.init();
    await admin.signIn('UL-ADM-0001', 'Admin2026!');
    await admin.setUserActive('local-user', false);
    expect(api.session()).toBeNull();
    await expect(api.saveRequest(request())).rejects.toThrow('sesión');
    await admin.setUserActive('local-user', true);
    expect((await api.signIn('usuario@equipos.example', 'Usuario2026!')).carnet).toBe(
      'UL-2026-0001',
    );
    api.signOut();
    expect(api.session()).toBeNull();
    expect(session.getItem('ulacit-campus-session-v1')).toBeNull();
  });
  test('QA-AF-03 no permite reducir aforo por debajo de solicitudes activas', async () => {
    const { api } = await setup('admin');
    const room = api.load().resources.find((r) => r.id === 'room-01');
    await expect(api.saveResource({ ...room, capacity: 3 })).rejects.toThrow('aforo');
    await expect(api.saveResource({ ...room, category: 'computers', capacity: 0 })).rejects.toThrow(
      'categoría',
    );
    await api.saveResource({ ...room, capacity: 4 });
    expect(api.load().resources.find((r) => r.id === room.id).capacity).toBe(4);
  });
  test('QA-AF-04 vuelve a verificar aforo en la aprobación', async () => {
    const { api, storage } = await setup('admin');
    const state = JSON.parse(storage.getItem(STORAGE_KEY));
    state.resources.find((r) => r.id === 'room-01').capacity = 2;
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    await expect(api.review('request-003', 'approve')).rejects.toThrow('cantidad de personas');
  });
  test('QA-ES-03 mantenimiento y controles de entrega/devolución', async () => {
    const { api } = await setup();
    const id = await api.saveRequest(request('laptop-02', 0));
    await api.signIn('UL-ADM-0001', 'Admin2026!');
    await api.review(id, 'approve');
    await api.deliver(id, 'Persona responsable');
    await expect(api.cancel(id)).rejects.toThrow('no se puede cancelar');
    const eq = api.load().resources.find((r) => r.id === 'laptop-02');
    await expect(api.saveResource({ ...eq, status: 'maintenance' })).rejects.toThrow('devolución');
    await expect(api.finish(id, 'invalid')).rejects.toThrow('condición');
    await api.finish(id, 'good', 'Sin daños');
    await expect(api.finish(id)).rejects.toThrow('debe');
    expect(api.load().resources.find((r) => r.id === eq.id).status).toBe('available');
  });
  test('QA-ES-04 reservas no finalizan antes de fecha final y las denegaciones requieren motivo', async () => {
    const { api } = await setup('admin');
    await api.review('request-003', 'approve');
    await expect(api.finish('request-003')).rejects.toThrow('reserva debe haber finalizado');
    await expect(api.review('request-001', 'reject', { note: ' ' })).rejects.toThrow('Motivo');
    await expect(api.review('request-001', 'otra')).rejects.toThrow('Acción');
    await expect(api.deliver('request-001', 'Responsable')).rejects.toThrow('fechas aprobadas');
  });
  test('QA-VAL-01 entradas de inventario y cuentas, sin escrituras parciales', async () => {
    const { api, storage } = await setup('admin');
    const before = storage.getItem(STORAGE_KEY),
      eq = api.load().resources[0];
    for (const values of [
      { ...eq, code: 'EQ-002' },
      { ...eq, category: 'inexistente' },
      { ...eq, status: 'retired' },
      { ...eq, name: ' ' },
      { ...eq, category: 'rooms', capacity: -1 },
    ])
      await expect(api.saveResource(values)).rejects.toThrow();
    expect(storage.getItem(STORAGE_KEY)).toBe(before);
    await expect(
      api.createUser({ name: 'A', email: 'invalido', password: 'Password123!' }),
    ).rejects.toThrow('correo');
    await expect(
      api.createUser({ name: 'A', email: 'usuario@equipos.example', password: 'Password123!' }),
    ).rejects.toThrow('existe');
    await expect(
      api.createUser({ name: 'A', email: 'a@qa.test', password: 'corta' }),
    ).rejects.toThrow('8 caracteres');
    await expect(api.setUserActive('local-admin', false)).rejects.toThrow('Solo puede');
    expect(storage.getItem(STORAGE_KEY)).toBe(before);
  });
  test('QA-PER-01 acciones protegidas con usuario y sin sesión', async () => {
    const { api } = await setup();
    for (const op of [
      () => api.deliver('request-001', 'A'),
      () => api.finish('request-002'),
      () => api.setUserActive('local-admin', false),
      () => api.createUser({ password: 'Password123!' }),
    ])
      await expect(op()).rejects.toThrow('administrador');
    await expect(api.saveRequest({ ...request(), id: 'no-existe' })).rejects.toThrow('permiso');
    api.signOut();
    expect(() => api.load()).toThrow('sesión');
    expect(() => api.availability('charger-01', today(), today())).toThrow('sesión');
  });
});
describe('QA-DAT persistencia y recuperación sin pérdida', () => {
  test('QA-DAT-01 JSON inválido o esquema incompleto no se reemplaza', async () => {
    const storage = memory();
    storage.setItem(STORAGE_KEY, '{invalido');
    const api = createCampusStore(storage, memory());
    await expect(api.init()).rejects.toThrow('datos locales');
    expect(storage.getItem(STORAGE_KEY)).toBe('{invalido');
    expect(() => parseState('{}')).toThrow('datos locales');
    const { storage: valid } = await setup();
    const state = JSON.parse(valid.getItem(STORAGE_KEY));
    state.resources = null;
    expect(() => parseState(JSON.stringify(state))).toThrow('datos locales');
  });
  test('QA-DAT-02 cuota agotada revierte solicitud e historial', async () => {
    const { api, storage } = await setup();
    const before = storage.getItem(STORAGE_KEY);
    const original = storage.setItem;
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    await expect(api.saveRequest(request())).rejects.toThrow('operación no se registró');
    expect(storage.getItem(STORAGE_KEY)).toBe(before);
    storage.setItem = original;
    await api.saveRequest(request());
    expect(api.load().requests).toHaveLength(5);
  });
  test('QA-DAT-03 almacenamiento y sesión bloqueados', async () => {
    expect(() =>
      readStored(
        {
          getItem: () => {
            throw new Error();
          },
        },
        'key',
      ),
    ).toThrow('leer');
    expect(() =>
      writeStored(
        {
          setItem: () => {
            throw new Error();
          },
        },
        'key',
        {},
      ),
    ).toThrow('guardar');
    const { storage } = await setup();
    const session = {
      getItem: () => null,
      setItem: () => {
        throw new Error();
      },
      removeItem: () => {},
    };
    const api = createCampusStore(storage, session);
    await expect(api.signIn('UL-2026-0001', 'Usuario2026!')).rejects.toThrow('guardar la sesión');
    expect(api.session()).toBeNull();
  });
  test.each(['profiles', 'resources', 'requests', 'history'])(
    'QA-DAT-04 detecta id duplicado en %s',
    async (key) => {
      const { storage } = await setup();
      const state = JSON.parse(storage.getItem(STORAGE_KEY));
      state[key].push(state[key][0]);
      expect(() => parseState(JSON.stringify(state))).toThrow();
    },
  );
  test('QA-DAT-05 no inicia sesión con datos corruptos y no los borra', async () => {
    const { api, storage } = await setup();
    storage.setItem(STORAGE_KEY, 'null');
    expect(() => api.session()).toThrow('datos locales');
    expect(storage.getItem(STORAGE_KEY)).toBe('null');
  });
});
describe('QA-NAV rutas', () => {
  test('QA-NAV-01 conserva categoría y protege rutas según rol', () => {
    expect(resolveRoute('#catalog/headphones', ['home', 'catalog'])).toEqual({
      page: 'catalog',
      category: 'headphones',
      hash: '#catalog/headphones',
    });
    expect(resolveRoute('#inventory', ['home', 'catalog']).page).toBe('home');
    expect(resolveRoute('#catalog/constructor', ['home', 'catalog']).category).toBe('');
    expect(resolveRoute('#catalog/incorrecta', ['home', 'catalog']).hash).toBe('#catalog');
  });
});
