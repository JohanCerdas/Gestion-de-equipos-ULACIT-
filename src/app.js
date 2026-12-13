import { createDemo } from './data/demo.js';
import { createSupabase } from './data/supabase.js';
import { loginView } from './modules/auth.js';
import { equipmentForm } from './modules/equipment.js';
import { reservationForm, cancelReservation, deliverForm } from './modules/reservations.js';
import { returnForm } from './modules/returns.js';
import { historyView } from './modules/history.js';
import { loansView } from './modules/loans.js';
import { escape, badge, table, empty, toast, modal, select } from './lib/ui.js';
import { formatDate, toISO, validatePeriod } from './lib/dates.js';

const config = window.ULACIT_CONFIG || {};
// __TEST_DEMO__ se reemplaza al compilar; no se puede habilitar por URL o localStorage.
const configured = Boolean(
  config.supabaseUrl &&
  config.supabaseKey &&
  !config.supabaseUrl.includes('SU-PROYECTO') &&
  !config.supabaseKey.includes('SU-CLAVE'),
);
let realApi;
try {
  if (configured) realApi = createSupabase(config);
} catch (error) {
  toast(`Configuración inválida: ${error.message}`, true);
}
let api,
  profile,
  data,
  route = 'dashboard',
  filters = {},
  availability = null,
  loading = false,
  epoch = 0;
const app = document.querySelector('#app');
const titles = {
  dashboard: ['Inicio', 'Una vista clara de sus equipos y próximos movimientos.'],
  catalog: ['Catálogo de equipos', 'Encuentre un equipo y consulte disponibilidad por horario.'],
  reservations: ['Reservas', 'Consulte y gestione los horarios reservados.'],
  loans: ['Préstamos', 'Seguimiento de equipos entregados y devoluciones.'],
  equipment: ['Inventario de equipos', 'Registre equipos y controle su mantenimiento.'],
  history: ['Historial de movimientos', 'Consulte el registro de operaciones.'],
  users: ['Usuarios y roles', 'Administre el acceso a las funciones del portal.'],
};
const paths = {
  dashboard:
    '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  catalog: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  reservations:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h4"/>',
  loans: '<path d="M3 7h14m-4-4 4 4-4 4M21 17H7m4-4-4 4 4 4"/>',
  equipment: '<path d="m12 3 9 5v9l-9 5-9-5V8l9-5Zm0 9v10M3 8l9 4 9-4M7.5 5.5l9 5"/>',
  history: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6m3-4v6l4 2"/>',
  users:
    '<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 4a4 4 0 0 1 0 8m1 3a6 6 0 0 1 4 6"/>',
};
const icon = (key) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths[key] || paths.catalog}</svg>`;
const brand = () =>
  `<div class="brand">${config.logoUrl ? `<img src="${escape(config.logoUrl)}" alt="ULACIT" class="brand-logo">` : '<strong class="brand-name">ULACIT</strong>'}<span>Gestión de equipos</span></div>`;
const admin = () => profile?.role === 'admin';
const allowed = () => [
  'dashboard',
  'catalog',
  'reservations',
  'loans',
  'history',
  ...(admin() ? ['equipment', 'users'] : []),
];
const eqName = (id) => data?.equipment.find((e) => e.id === id)?.name || '—';
const personName = (id) => data?.profiles.find((p) => p.id === id)?.full_name || '—';
const context = () => ({
  api,
  data,
  admin: admin(),
  refresh,
  equipmentName: eqName,
  personName,
  period: availability ? { start: filters.start, end: filters.end } : null,
});

function renderLogin(message = '') {
  history.replaceState(null, '', location.pathname + location.search);
  app.innerHTML = loginView(Boolean(realApi), brand(), message, __TEST_DEMO__);
  app.querySelector('#toggle-password')?.addEventListener('click', (event) => {
    const input = app.querySelector('#login-password');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    event.currentTarget.textContent = show ? 'Ocultar' : 'Mostrar';
    event.currentTarget.setAttribute('aria-pressed', String(show));
    event.currentTarget.setAttribute(
      'aria-label',
      show ? 'Ocultar contraseña' : 'Mostrar contraseña',
    );
  });
  app.querySelector('#login-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Iniciando sesión…';
    try {
      if (!realApi) throw new Error('El acceso aún no está configurado.');
      api = realApi;
      profile = await api.signIn(values.get('email').trim(), values.get('password'));
      filters = {};
      availability = null;
      route = 'dashboard';
      history.replaceState(null, '', '#dashboard');
      await refresh();
    } catch (error) {
      renderLogin(error.message);
    }
  });
  if (__TEST_DEMO__)
    app.querySelectorAll('[data-demo]').forEach(
      (button) =>
        (button.onclick = async () => {
          api = createDemo();
          profile = await api.signIn(button.dataset.demo);
          filters = {};
          availability = null;
          route = 'dashboard';
          history.replaceState(null, '', '#dashboard');
          await refresh();
        }),
    );
}
async function refresh() {
  const version = ++epoch;
  loading = true;
  render();
  try {
    const current = await api.session();
    if (version !== epoch) return;
    if (!current) {
      profile = null;
      renderLogin('Su sesión finalizó. Ingrese nuevamente.');
      return;
    }
    profile = current;
    const records = await api.load();
    if (route === 'catalog' && availability && filters.start && filters.end) {
      if (Date.parse(toISO(filters.start)) > Date.now())
        availability = await api.availability(toISO(filters.start), toISO(filters.end));
      else {
        availability = null;
        delete filters.available;
      }
    }
    if (version !== epoch) return;
    data = records;
    loading = false;
    if (!allowed().includes(route)) route = 'dashboard';
    render();
  } catch (error) {
    if (version !== epoch) return;
    loading = false;
    data = null;
    render(error.message);
  }
}
function render(error = '') {
  if (!profile) return renderLogin();
  const [title, subtitle] = titles[route];
  app.innerHTML = `<div class="app-shell"><aside class="sidebar">${brand()}<p class="nav-caption">${admin() ? 'ADMINISTRACIÓN' : 'PORTAL DEL USUARIO'}</p><nav aria-label="Navegación principal">${allowed()
    .map(
      (key) =>
        `<a href="#${key}" ${route === key ? 'aria-current="page"' : ''}>${icon(key)}<span>${key === 'reservations' && !admin() ? 'Mis reservas' : key === 'loans' && !admin() ? 'Mis préstamos' : titles[key][0]}</span></a>`,
    )
    .join(
      '',
    )}</nav><div class="sidebar-bottom"><span class="status-dot"></span> ${api.demo ? 'Entorno de demostración' : 'Conectado a Supabase'}<small>Horario de Costa Rica · UTC−6</small></div></aside><div class="workspace"><header class="topbar"><span class="topbar-label">Portal de gestión de equipos</span><div class="account"><span class="avatar" aria-hidden="true">${escape(profile.full_name[0])}</span><div><strong>${escape(profile.full_name)}</strong><small>${admin() ? 'Administrador' : 'Usuario'}</small></div><button class="text-button" id="logout">Salir</button></div></header>${api.demo ? '<div class="demo-banner"><strong>Modo demostración</strong><span>Datos ficticios en memoria · Sin autenticación ni persistencia reales · Se reinicia al recargar</span></div>' : ''}<main id="main" tabindex="-1"><div class="page-heading"><div><p class="eyebrow">GESTIÓN DE EQUIPOS</p><h1>${title}</h1><p class="muted">${subtitle}</p></div>${route === 'equipment' ? '<button class="button" id="add-equipment">+ Registrar equipo</button>' : route === 'dashboard' || route === 'reservations' ? '<a class="button" href="#catalog">+ Nueva reserva</a>' : ''}</div>${loading ? '<div class="loading" role="status">Cargando registros…</div>' : error ? `<div class="error-panel" role="alert"><h2>No se pudieron cargar los registros</h2><p>${escape(error)}</p><button class="button" id="retry">Reintentar</button></div>` : data ? content() : ''}</main><footer class="page-footer">ULACIT · Gestión de equipos <span>Reservas, préstamos y devoluciones</span></footer></div></div>`;
  bind();
}
function content() {
  if (route === 'dashboard') return dashboard();
  if (route === 'catalog') return catalog();
  if (route === 'equipment') return inventory();
  if (route === 'reservations') return reservationPage();
  if (route === 'loans')
    return `<section class="panel"><div class="section-heading"><h2>${admin() ? 'Control de préstamos' : 'Mis préstamos'}</h2><span class="muted small">${data.loans.filter((l) => !l.returned_at).length} activos</span></div>${loansView(context())}</section>`;
  if (route === 'history') return historyPage();
  return usersPage();
}
function dashboard() {
  const upcoming = data.reservations
    .filter((r) => r.status === 'reserved' && Date.parse(r.ends_at) > Date.now())
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const active = data.loans.filter((l) => !l.returned_at);
  const stats = admin()
    ? [
        ['Equipos registrados', data.equipment.length, 'equipment', 'Total del inventario'],
        ['Reservas pendientes', upcoming.length, 'reservations', 'En curso o próximas'],
        ['Préstamos activos', active.length, 'loans', 'Pendientes de devolución'],
        [
          'En mantenimiento',
          data.equipment.filter((e) => e.status === 'maintenance').length,
          'catalog',
          'Fuera de servicio',
        ],
      ]
    : [
        ['Próximas reservas', upcoming.length, 'reservations', 'En curso o próximas'],
        ['Préstamos activos', active.length, 'loans', 'Equipos a su cargo'],
        ['Movimientos', data.history.length, 'history', 'En su historial personal'],
      ];
  return `<section class="welcome"><div><h2>${admin() ? 'Todo bajo control.' : `Hola, ${escape(profile.full_name.split(' ')[0])}.`}</h2><p>${admin() ? 'Consulte la actividad y gestione los recursos de la universidad.' : 'Aquí encontrará sus próximas reservas y los equipos que tiene a cargo.'}</p></div><div class="welcome-symbol">${icon('equipment')}</div></section><div class="stats">${stats.map(([title, count, key, hint]) => `<a href="#${key === 'catalog' && admin() ? 'equipment' : key}" class="stat"><div><span>${title}</span>${icon(key)}</div><strong>${count}</strong><small>${hint}</small></a>`).join('')}</div><section class="panel"><div class="section-heading"><h2>${admin() ? 'Próximas reservas' : 'Mis próximas reservas'}</h2><a href="#reservations" class="text-button">Ver todas →</a></div>${reservationTable(upcoming.slice(0, 5))}</section><section class="panel"><div class="section-heading"><h2>Préstamos activos</h2><a href="#loans" class="text-button">Ver préstamos →</a></div>${loansView(context(), true)}</section>`;
}
const searchField = (placeholder = 'Buscar por nombre o código') =>
  `<label class="search-label"><span class="sr-only">Buscar</span><input name="search" type="search" value="${escape(filters.search || '')}" placeholder="${placeholder}"></label>`;
const optionList = (values, selected) =>
  values
    .map(
      (v) =>
        `<option value="${escape(v)}" ${v === selected ? 'selected' : ''}>${escape(v)}</option>`,
    )
    .join('');
function catalog() {
  const rows = data.equipment.filter(
    (e) =>
      `${e.name} ${e.code}`.toLowerCase().includes((filters.search || '').toLowerCase()) &&
      (!filters.category || e.category === filters.category) &&
      (!filters.available || availability?.find((a) => a.equipment_id === e.id)?.available),
  );
  return `<section class="panel filter-panel"><form id="catalog-filter"><div class="filter-row">${searchField()}<label><span class="sr-only">Categoría</span><select name="category"><option value="">Todas las categorías</option>${optionList([...new Set(data.equipment.map((e) => e.category))], filters.category)}</select></label><button class="button secondary">Buscar</button></div><div class="availability-filter"><div><strong>Consultar disponibilidad</strong><small>Indique el periodo completo en horario de Costa Rica.</small></div><label>Desde<input type="datetime-local" name="start" value="${escape(filters.start || '')}"></label><label>Hasta<input type="datetime-local" name="end" value="${escape(filters.end || '')}"></label><label class="checkbox"><input type="checkbox" name="available" ${filters.available ? 'checked' : ''}> Solo disponibles</label><button class="button" name="check" value="yes">Consultar</button></div></form>${availability ? `<p class="availability-note" role="status">Disponibilidad consultada: ${formatDate(toISO(filters.start))} — ${formatDate(toISO(filters.end))}. Se confirma de nuevo al guardar.</p>` : '<p class="muted small">El estado general del equipo no garantiza disponibilidad en un horario. Consulte el periodo antes de reservar.</p>'}</section><div class="results-heading"><h2>Equipos del catálogo</h2><span class="muted">${rows.length} resultados</span></div><div class="equipment-grid">${
    rows.length
      ? rows
          .map((e) => {
            const slot = availability?.find((a) => a.equipment_id === e.id);
            return `<article class="equipment-card"><div class="equipment-illustration">${icon(e.category === 'Computadoras' || e.category === 'Tabletas' ? 'catalog' : 'equipment')}<span>${escape(e.category)}</span></div><div class="equipment-content"><div class="card-meta"><span class="code">${escape(e.code)}</span>${badge(e.status)}</div><h3>${escape(e.name)}</h3><p class="muted">${escape(e.description)}</p><p class="location">${escape(e.location)}</p>${slot ? `<p class="slot ${slot.available ? 'yes' : 'no'}">${slot.available ? 'Disponible en el periodo' : 'No disponible en el periodo'}</p>` : ''}<button class="button secondary full" data-reserve="${e.id}" ${e.status === 'maintenance' || (slot && !slot.available) ? 'disabled' : ''}>Reservar equipo</button></div></article>`;
          })
          .join('')
      : empty('No se encontraron equipos con esos filtros.')
  }</div>`;
}
function inventory() {
  const rows = data.equipment.filter(
    (e) =>
      `${e.name} ${e.code}`.toLowerCase().includes((filters.search || '').toLowerCase()) &&
      (!filters.status || e.status === filters.status),
  );
  return `<section class="panel"><form id="simple-filter" class="filter-row padded">${searchField()}<label><span class="sr-only">Estado</span><select name="status"><option value="">Todos los estados</option><option value="available" ${filters.status === 'available' ? 'selected' : ''}>Disponible</option><option value="maintenance" ${filters.status === 'maintenance' ? 'selected' : ''}>En mantenimiento</option></select></label><button class="button secondary">Filtrar</button></form>${table(
    ['Código', 'Equipo', 'Categoría', 'Ubicación', 'Estado', 'Acciones'],
    rows.map(
      (e) =>
        `<tr><td class="code">${escape(e.code)}</td><td><strong>${escape(e.name)}</strong></td><td>${escape(e.category)}</td><td>${escape(e.location)}</td><td>${badge(e.status)}</td><td><button class="text-button" data-edit-equipment="${e.id}">Editar</button></td></tr>`,
    ),
  )}</section>`;
}
function reservationTable(rows) {
  return table(
    ['Equipo', ...(admin() ? ['Usuario'] : []), 'Horario', 'Estado', 'Acciones'],
    rows.map((r) => {
      const future = Date.parse(r.starts_at) > Date.now();
      const deliverable =
        !future &&
        Date.parse(r.ends_at) > Date.now() &&
        data.equipment.find((e) => e.id === r.equipment_id)?.status === 'available';
      return `<tr><td><strong>${escape(eqName(r.equipment_id))}</strong><small>${escape(r.purpose)}</small></td>${admin() ? `<td>${escape(personName(r.user_id))}</td>` : ''}<td>${formatDate(r.starts_at)}<small>Hasta ${formatDate(r.ends_at)}</small></td><td>${badge(r.status)}</td><td><div class="row-actions">${r.status === 'reserved' ? `${future ? `<button class="text-button" data-edit-reservation="${r.id}">Modificar</button>` : ''}${future || admin() ? `<button class="text-button danger" data-cancel="${r.id}">Cancelar</button>` : ''}${admin() && deliverable ? `<button class="text-button" data-deliver="${r.id}">Entregar</button>` : ''}` : '—'}</div></td></tr>`;
    }),
  );
}
function reservationPage() {
  const rows = data.reservations
    .filter(
      (r) =>
        (!filters.status || r.status === filters.status) &&
        `${eqName(r.equipment_id)} ${personName(r.user_id)} ${r.purpose}`
          .toLowerCase()
          .includes((filters.search || '').toLowerCase()),
    )
    .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  return `<section class="panel"><form id="simple-filter" class="filter-row padded">${searchField(admin() ? 'Buscar equipo, usuario o motivo' : 'Buscar equipo o motivo')}<label><span class="sr-only">Estado</span><select name="status"><option value="">Todos los estados</option>${[
    ['reserved', 'Reservada'],
    ['cancelled', 'Cancelada'],
    ['checked_out', 'Entregada'],
    ['completed', 'Completada'],
  ]
    .map(([v, t]) => `<option value="${v}" ${filters.status === v ? 'selected' : ''}>${t}</option>`)
    .join(
      '',
    )}</select></label><button class="button secondary">Filtrar</button></form>${reservationTable(rows)}</section>`;
}
function historyPage() {
  return `<section class="panel"><form id="simple-filter" class="filter-row padded wrap">${searchField('Buscar movimiento, equipo o detalle')}<label><span class="sr-only">Movimiento</span><select name="action"><option value="">Todos los movimientos</option>${optionList([...new Set(data.history.map((h) => h.action))], filters.action)}</select></label><label>Desde<input type="date" name="from" value="${escape(filters.from || '')}"></label><label>Hasta<input type="date" name="to" value="${escape(filters.to || '')}"></label><button class="button secondary">Filtrar</button></form>${historyView(context(), filters)}</section>`;
}
function usersPage() {
  return `<div class="notice page-notice">Los usuarios se crean desde Supabase Authentication. Un administrador puede cambiar el rol de otras cuentas; no puede modificar el suyo.</div><section class="panel">${table(
    ['Nombre', 'Rol actual', 'Acciones'],
    data.profiles.map(
      (p) =>
        `<tr><td><strong>${escape(p.full_name)}</strong>${p.id === profile.id ? '<small>Su cuenta</small>' : ''}</td><td>${badge(p.role)}</td><td>${p.id === profile.id ? '—' : `<button class="text-button" data-role="${p.id}">Cambiar rol</button>`}</td></tr>`,
    ),
  )}</section>`;
}
function bind() {
  document.querySelector('#logout')?.addEventListener('click', async () => {
    try {
      await api.signOut();
      ++epoch;
      profile = null;
      data = null;
      route = 'dashboard';
      filters = {};
      availability = null;
      document.querySelector('#modal').close();
      renderLogin();
    } catch (error) {
      toast(error.message, true);
    }
  });
  document.querySelector('#retry')?.addEventListener('click', refresh);
  document
    .querySelector('#add-equipment')
    ?.addEventListener('click', () => equipmentForm(context()));
  app
    .querySelectorAll('[data-reserve]')
    .forEach((b) => (b.onclick = () => reservationForm(context(), b.dataset.reserve)));
  app.querySelectorAll('[data-edit-equipment]').forEach(
    (b) =>
      (b.onclick = () =>
        equipmentForm(
          context(),
          data.equipment.find((e) => e.id === b.dataset.editEquipment),
        )),
  );
  app.querySelectorAll('[data-edit-reservation]').forEach(
    (b) =>
      (b.onclick = () => {
        const r = data.reservations.find((r) => r.id === b.dataset.editReservation);
        reservationForm(context(), r.equipment_id, r);
      }),
  );
  app.querySelectorAll('[data-cancel]').forEach(
    (b) =>
      (b.onclick = () =>
        cancelReservation(
          context(),
          data.reservations.find((r) => r.id === b.dataset.cancel),
        )),
  );
  app.querySelectorAll('[data-deliver]').forEach(
    (b) =>
      (b.onclick = () =>
        deliverForm(
          context(),
          data.reservations.find((r) => r.id === b.dataset.deliver),
        )),
  );
  app.querySelectorAll('[data-return]').forEach(
    (b) =>
      (b.onclick = () =>
        returnForm(
          context(),
          data.loans.find((l) => l.id === b.dataset.return),
        )),
  );
  app.querySelectorAll('[data-role]').forEach(
    (b) =>
      (b.onclick = () => {
        const target = data.profiles.find((p) => p.id === b.dataset.role);
        modal(
          'Cambiar rol',
          `<p>Cuenta: <strong>${escape(target.full_name)}</strong></p>${select(
            'role',
            'Nuevo rol',
            [
              ['user', 'Usuario'],
              ['admin', 'Administrador'],
            ],
            target.role,
          )}`,
          async (values) => {
            await api.setRole(target.id, values.role);
            await refresh();
            toast('Rol actualizado.');
          },
        );
      }),
  );
  document.querySelector('#simple-filter')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (values.from && values.to && values.from > values.to) {
      toast('La fecha final debe ser posterior al inicio.', true);
      return;
    }
    filters = values;
    render();
  });
  document.querySelector('#catalog-filter')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    buttons.forEach((b) => (b.disabled = true));
    const version = epoch;
    try {
      let slots = null;
      if (values.start || values.end || values.available || event.submitter?.value === 'yes') {
        if (!values.start || !values.end)
          throw new Error('Complete ambas fechas para consultar disponibilidad.');
        const start = toISO(values.start),
          end = toISO(values.end);
        validatePeriod(start, end);
        slots = await api.availability(start, end);
      }
      if (version !== epoch || route !== 'catalog') return;
      filters = values;
      availability = slots;
      render();
    } catch (error) {
      toast(error.message, true);
      buttons.forEach((b) => (b.disabled = false));
    }
  });
}
window.addEventListener('hashchange', () => {
  if (!profile) return;
  const next = location.hash.slice(1);
  if (next === 'main') return;
  route = allowed().includes(next) ? next : 'dashboard';
  filters = {};
  availability = null;
  render();
});
realApi?.onSignedOut(() => {
  if (api === realApi) {
    ++epoch;
    profile = null;
    data = null;
    document.querySelector('#modal').close();
    renderLogin();
  }
});
if (realApi) {
  try {
    profile = await realApi.session();
    if (profile) {
      api = realApi;
      route = allowed().includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard';
      await refresh();
    } else renderLogin();
  } catch (error) {
    renderLogin(error.message);
  }
} else renderLogin();
