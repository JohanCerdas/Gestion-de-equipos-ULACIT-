import { createCampusStore, STORAGE_KEY } from './store.js';
import {
  ACTIVE,
  STATE_LABELS,
  CATEGORY_LABELS,
  today,
  dateFromInstant,
  dateLabel,
  rangeLabel,
  activeCount,
  validateDates,
} from './rules.js';
import { icon, illustration } from './icons.js';
import { resolveRoute } from './routes.js';
import { escape as e, modal, field, select, toast, table, empty } from '../lib/ui.js';

let store;
const root = document.querySelector('#app');
let data,
  page = 'home',
  filters = {},
  menuOpen = false;
const isAdmin = () => data?.profile.role === 'admin';
const profile = () => data.profile;
const resource = (id) => data.resources.find((r) => r.id === id);
const person = (id) => data.profiles.find((p) => p.id === id);
const names = {
  home: 'Inicio',
  catalog: 'Recursos y espacios',
  requests: 'Mis solicitudes',
  loans: 'Mis préstamos',
  events: 'Eventos',
  history: 'Mi historial',
  card: 'Mi carnet',
  inventory: 'Inventario',
  users: 'Usuarios y carnets',
};
const name = (key) =>
  isAdmin() && key === 'requests'
    ? 'Solicitudes'
    : isAdmin() && key === 'loans'
      ? 'Préstamos y devoluciones'
      : isAdmin() && key === 'history'
        ? 'Historial general'
        : names[key];
const routes = () =>
  isAdmin()
    ? ['home', 'requests', 'inventory', 'loans', 'events', 'users', 'history']
    : ['home', 'catalog', 'requests', 'loans', 'events', 'history', 'card'];
const routeIcon = (key) =>
  ({
    home: 'home',
    catalog: 'computers',
    requests: 'calendar',
    loans: 'box',
    events: 'events',
    history: 'history',
    card: 'card',
    inventory: 'box',
    users: 'users',
  })[key];
const status = (value) =>
  `<span class="campus-status ${value}"><i></i>${STATE_LABELS[value] || e(value)}</span>`;
const brand = () =>
  '<img src="./assets/ulacit-oficial-blanco.webp" alt="ULACIT · Universidad Latinoamericana de Ciencia y Tecnología" class="official-logo">';
const button = (action, id, text, kind = 'text-button') =>
  `<button type="button" class="${kind}" data-action="${action}" data-id="${e(id)}">${text}</button>`;
const count = () => activeCount({ requests: data.requests }, profile().id);
function update() {
  data = store.load();
  if (!routes().includes(page)) page = 'home';
  render();
}
async function run(operation, message) {
  await operation();
  update();
  if (message) toast(message);
}
function navigate(next, push = true) {
  const target = resolveRoute(next, routes());
  page = target.page;
  filters = target.category ? { category: target.category } : {};
  menuOpen = false;
  document.querySelector('#modal').close();
  if (push && location.hash !== target.hash) history.pushState(null, '', target.hash);
  render();
  document.querySelector('#main').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function login(message = '') {
  data = null;
  menuOpen = false;
  root.innerHTML = `<div class="campus-login"><aside class="login-brand-panel">${brand()}<div class="login-brand-copy"><span class="login-rule"></span><p class="eyebrow">SERVICIOS DEL CAMPUS</p><h1>Gestión de recursos<br>universitarios.</h1><p>Solicitudes, reservas y control de préstamos.</p></div><small>ULACIT · Gestión de recursos universitarios</small></aside><main id="main" class="campus-login-main"><div class="campus-login-card"><div class="login-kicker">ACCESO AL SISTEMA</div><h2>Iniciar sesión</h2><p>Acceda con su carnet para solicitar recursos<br class="desktop-only"> y consultar sus reservas y préstamos.</p><form id="campus-login-form"><label for="carnet">Número de carnet o correo</label><input id="carnet" name="carnet" autocomplete="username" placeholder="Ej. UL-2026-0001" required><label for="password">Contraseña</label><div class="password-field"><input id="password" name="password" type="password" autocomplete="current-password" required><button type="button" id="show-password" aria-label="Mostrar contraseña">Mostrar</button></div><p class="form-error" role="alert">${e(message)}</p><button class="button full" type="submit">Iniciar sesión </button></form><details class="local-accounts"><summary>Cuentas para probar esta versión local</summary><div><strong>Usuario</strong><span>UL-2026-0001</span><code>Usuario2026!</code></div><div><strong>Administrador</strong><span>UL-ADM-0001</span><code>Admin2026!</code></div><p>Son cuentas de ejemplo locales. No corresponden a carnets ni credenciales institucionales.</p></details></div><small class="login-footnote">Reservas por fecha · Hasta 5 solicitudes activas por usuario</small></main></div>`;
  document.querySelector('#show-password').onclick = (event) => {
    const input = document.querySelector('#password');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    event.currentTarget.textContent = show ? 'Ocultar' : 'Mostrar';
    event.currentTarget.setAttribute(
      'aria-label',
      show ? 'Ocultar contraseña' : 'Mostrar contraseña',
    );
  };
  document.querySelector('#campus-login-form').onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget,
      values = new FormData(form),
      submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try {
      await store.signIn(values.get('carnet'), values.get('password'));
      page = 'home';
      filters = {};
      history.replaceState(null, '', '#home');
      update();
    } catch (error) {
      form.querySelector('.form-error').textContent = error.message;
      submit.disabled = false;
    }
  };
}
function render() {
  const pending = data.requests.filter((r) => r.status === 'pending').length;
  root.innerHTML = `<div class="campus-shell ${menuOpen ? 'menu-open' : ''}"><aside class="campus-sidebar"><a href="#home" class="sidebar-brand" aria-label="Inicio ULACIT">${brand()}</a><div class="portal-label">${isAdmin() ? 'PORTAL ADMINISTRATIVO' : 'PORTAL DEL USUARIO'}</div><nav aria-label="Navegación principal">${routes()
    .map(
      (key) =>
        `<a href="#${key}" ${page === key ? 'aria-current="page"' : ''}>${icon(routeIcon(key))}<span>${name(key)}</span>${isAdmin() && key === 'requests' && pending ? `<b class="nav-count">${pending}</b>` : ''}</a>`,
    )
    .join(
      '',
    )}</nav><div class="sidebar-support"><span>¿Cómo funciona?</span><small>Solicite por fecha. El administrador<br>revisará la disponibilidad.</small></div><button class="sidebar-logout" data-action="logout">${icon('logout')} Cerrar sesión</button></aside><div class="campus-workspace"><header class="campus-topbar"><button class="mobile-toggle" aria-label="Abrir menú" aria-expanded="${menuOpen}" data-action="menu">${icon('menu')}</button><strong>${isAdmin() ? 'Portal de Administración' : 'Portal de Usuario'}</strong><div class="topbar-account"><span class="role-chip">${icon('users')}${isAdmin() ? 'Administrador' : 'Usuario'}</span><div class="topbar-person"><strong>${e(profile().name)}</strong><small>${e(profile().carnet)}</small></div><span class="campus-avatar">${e(profile().name[0])}</span></div></header><main id="main" tabindex="-1" class="campus-main">${content()}</main><footer class="campus-footer"><span>ULACIT · Recursos del campus</span><span>Horario de Costa Rica · Reservas por días completos</span></footer></div></div>`;
  bind();
}
const heading = (title, subtitle, action = '') =>
  `<div class="campus-heading"><div><p class="eyebrow">${isAdmin() ? 'ADMINISTRACIÓN DEL CAMPUS' : 'GESTIÓN DE RECURSOS'}</p><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
function content() {
  if (page === 'home') return homeView();
  if (page === 'catalog') return catalogView();
  if (page === 'requests') return requestsView();
  if (page === 'loans') return loansView();
  if (page === 'events') return eventsView();
  if (page === 'card') return cardView();
  if (page === 'history') return historyView();
  if (page === 'inventory') return inventoryView();
  return usersView();
}
function metric(title, value, symbol, link, caption) {
  return `<a href="#${link}" class="campus-metric"><span class="metric-icon">${icon(symbol)}</span><div><span>${title}</span><strong>${value}</strong><small>${caption}</small></div></a>`;
}
function homeView() {
  const active = data.requests.filter((r) => ACTIVE.includes(r.status)),
    pending = data.requests.filter((r) => r.status === 'pending');
  const proposals = data.requests.filter((r) => r.status === 'proposed');
  const loans = data.requests.filter((r) => r.status === 'checked_out');
  const upcoming = data.requests
    .filter((r) => ['approved', 'pending', 'proposed'].includes(r.status) && r.end >= today())
    .sort((a, b) => a.start.localeCompare(b.start));
  return `${heading('Inicio', isAdmin() ? 'Una vista general de las solicitudes y los recursos de la universidad.' : 'Consulte el estado de sus solicitudes y préstamos.', isAdmin() ? `<a href="#requests" class="button">Revisar solicitudes </a>` : `<a href="#catalog" class="button">+ Nueva solicitud</a>`)}<section class="campus-welcome"><div><span class="eyebrow">${isAdmin() ? 'CENTRO DE GESTIÓN' : 'RESUMEN DE ACTIVIDAD'}</span><h2>${isAdmin() ? 'Control de solicitudes' : `¡Hola, ${e(profile().name.split(' ')[0])}!`}</h2><p>${isAdmin() ? 'Solicitudes pendientes, disponibilidad y préstamos activos.' : 'Consulte recursos disponibles y gestione sus solicitudes.'}</p>${!isAdmin() ? `<span class="welcome-carnet">${icon('card')} Carnet ${e(profile().carnet)}</span>` : ''}</div><span class="welcome-calendar">${icon(isAdmin() ? 'box' : 'calendar')}</span></section><div class="campus-metrics">${isAdmin() ? metric('Por revisar', pending.length, 'clock', 'requests', 'Solicitudes pendientes') + metric('Préstamos activos', loans.length, 'box', 'loans', 'Por recibir de vuelta') + metric('Recursos registrados', data.resources.length, 'computers', 'inventory', 'Equipos y espacios') + metric('Fechas propuestas', proposals.length, 'calendar', 'requests', 'Esperando al usuario') : metric('Mis solicitudes', active.length, 'calendar', 'requests', 'De 5 activas permitidas') + metric('Préstamos activos', loans.length, 'box', 'loans', 'Equipos a su cargo') + metric('Fechas por confirmar', proposals.length, 'clock', 'requests', 'Revise las propuestas')}</div>${!isAdmin() && proposals.length ? `<div class="action-notice">${icon('calendar')}<div><strong>Tiene ${proposals.length} propuesta${proposals.length > 1 ? 's' : ''} de fecha alternativa</strong><p>El administrador encontró otra opción. Revísela para confirmar su reserva.</p></div><a href="#requests" class="text-button">Revisar propuestas</a></div>` : ''}<div class="home-columns"><section class="panel"><div class="campus-panel-title"><h2>${icon('calendar')}${isAdmin() ? 'Solicitudes recientes' : 'Mis próximas solicitudes'}</h2><a href="#requests">Ver todas</a></div>${requestPreview(isAdmin() ? [...data.requests].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4) : upcoming.slice(0, 3))}</section><section class="panel ${isAdmin() ? '' : 'reservation-limit-panel'}"><div class="campus-panel-title"><h2>${icon(isAdmin() ? 'box' : 'info')}${isAdmin() ? 'Estado de los recursos' : 'Su cupo de solicitudes'}</h2></div>${isAdmin() ? `<div class="resource-summary"><div><span>En servicio</span><strong>${data.resources.filter((r) => r.status === 'available').length}</strong></div><div><span>En mantenimiento</span><strong>${data.resources.filter((r) => r.status === 'maintenance').length}</strong></div><a href="#inventory" class="button secondary full">Gestionar inventario</a></div>` : `<div class="limit-content"><strong>${count()}<span> / 5</span></strong><p>solicitudes activas</p><div class="limit-track">${Array.from({ length: 5 }, (_, i) => `<span class="${i < count() ? 'filled' : ''}"></span>`).join('')}</div><small>Se cuentan las pendientes, aprobadas, propuestas y los préstamos activos.</small><a href="#card" class="text-button">Ver mi carnet</a></div>`}</section></div>${
    !isAdmin()
      ? `<section class="browse-section"><div class="results-heading"><h2>Categorías de recursos</h2><a href="#catalog" class="text-button">Consultar catálogo</a></div><div class="category-shortcuts">${Object.entries(
          CATEGORY_LABELS,
        )
          .map(
            ([key, label]) =>
              `<a href="#catalog/${key}"><span>${icon(key)}</span><strong>${label}</strong></a>`,
          )
          .join('')}</div></section>`
      : ''
  }`;
}
function requestPreview(rows) {
  return rows.length
    ? `<div class="request-preview-list">${rows
        .map((r) => {
          const eq = resource(r.resource_id);
          return `<div class="request-preview"><div class="mini-illustration">${illustration(eq.category)}</div><div class="preview-info"><strong>${e(r.title || eq.name)}</strong><small>${e(eq.code)} · ${isAdmin() ? e(person(r.user_id)?.name || '') : r.type === 'loan' ? 'Préstamo de equipo' : 'Reserva de espacio o recurso'}</small><span>${icon('calendar')}${rangeLabel(r)}</span></div>${status(r.status)}</div>`;
        })
        .join('')}</div>`
    : empty('Todavía no hay solicitudes. Explore los recursos para comenzar.');
}
function search(placeholder = 'Buscar por nombre o código') {
  return `<label class="campus-search"><span class="sr-only">Buscar</span>${icon('search')}<input type="search" name="search" value="${e(filters.search || '')}" placeholder="${placeholder}"></label>`;
}
function categorySelect() {
  return `<label><span class="filter-caption">Categoría</span><select name="category" aria-label="Categoría"><option value="">Todas las categorías</option>${Object.entries(
    CATEGORY_LABELS,
  )
    .map(
      ([key, label]) =>
        `<option value="${key}" ${filters.category === key ? 'selected' : ''}>${label}</option>`,
    )
    .join('')}</select></label>`;
}
function catalogView() {
  let rows = data.resources.filter(
    (r) =>
      `${r.name} ${r.code}`.toLowerCase().includes((filters.search || '').toLowerCase()) &&
      (!filters.category || r.category === filters.category),
  );
  if (filters.onlyAvailable && filters.start && filters.end)
    rows = rows.filter((r) => store.availability(r.id, filters.start, filters.end));
  return `${heading('Recursos y espacios', 'Encuentre lo que necesita y envíe su solicitud al administrador.')}<div class="catalog-layout"><aside class="catalog-categories"><h2>Categorías</h2><button class="${!filters.category ? 'selected' : ''}" data-action="category" data-id="">${icon('box')}Todos los recursos<span>${data.resources.length}</span></button>${Object.entries(
    CATEGORY_LABELS,
  )
    .map(
      ([key, label]) =>
        `<button class="${filters.category === key ? 'selected' : ''}" data-action="category" data-id="${key}">${icon(key)}${label}<span>${data.resources.filter((r) => r.category === key).length}</span></button>`,
    )
    .join(
      '',
    )}<div class="catalog-tip">${icon('info')}<p>Las reservas se realizan por <strong>días completos</strong>. No necesita indicar una hora.</p></div></aside><div class="catalog-results"><section class="panel catalog-filters"><form id="catalog-filters"><div class="catalog-search-row">${search()}<button class="button secondary" type="submit">Buscar</button></div><div class="campus-date-filters"><label>Fecha de inicio<input name="start" type="date" min="${today()}" value="${e(filters.start || '')}"></label><label>Fecha final<input name="end" type="date" min="${filters.start || today()}" value="${e(filters.end || '')}"></label><label class="checkbox"><input type="checkbox" name="onlyAvailable" ${filters.onlyAvailable ? 'checked' : ''}> Solo disponibles</label><button class="button" type="submit">Consultar</button></div></form></section><div class="results-heading"><h2>${filters.category ? CATEGORY_LABELS[filters.category] : 'Todos los recursos'}</h2><span>${rows.length} recursos · ${count()} de 5 solicitudes activas</span></div>${filters.start ? `<p class="period-indicator">${icon('calendar')} Disponibilidad del ${dateLabel(filters.start)} al ${dateLabel(filters.end)}</p>` : ''}<div class="campus-resource-grid">${rows.length ? rows.map(catalogCard).join('') : empty('No encontramos recursos con estos filtros.')}</div></div></div>`;
}
function catalogCard(eq) {
  const checked = filters.start && filters.end;
  const free = checked
    ? store.availability(eq.id, filters.start, filters.end)
    : eq.status === 'available';
  return `<article class="campus-resource-card"><div class="resource-picture">${illustration(eq.category)}<span>${CATEGORY_LABELS[eq.category]}</span></div><div class="resource-card-body"><div class="resource-code-row"><span class="code">${e(eq.code)}</span><span class="resource-state ${free ? 'free' : 'busy'}">${eq.status === 'maintenance' ? 'En mantenimiento' : checked ? (free ? 'Disponible para estas fechas' : 'No disponible para estas fechas') : 'En servicio'}</span></div><h3>${e(eq.name)}</h3><p>${e(eq.description)}</p><span class="resource-location">${icon('pin')}${e(eq.location)}</span>${eq.capacity ? `<span class="resource-capacity">${icon('users')}Hasta ${eq.capacity} personas</span>` : ''}<div class="resource-card-actions">${button('detail', eq.id, 'Ver detalle', 'button secondary')}<button class="button" data-action="request" data-id="${eq.id}" ${!free || count() >= 5 ? 'disabled' : ''}>${eq.category === 'events' ? 'Programar' : 'Solicitar'}</button></div></div></article>`;
}
function requestsView() {
  const rows = data.requests
    .filter(
      (r) =>
        (!filters.status || r.status === filters.status) &&
        `${r.code} ${resource(r.resource_id).name} ${person(r.user_id)?.name} ${person(r.user_id)?.carnet}`
          .toLowerCase()
          .includes((filters.search || '').toLowerCase()),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return `${heading(isAdmin() ? 'Gestión de solicitudes' : 'Mis solicitudes', isAdmin() ? 'Revise cada solicitud, confirme disponibilidad o proponga otras fechas.' : 'Consulte las respuestas del administrador y confirme sus fechas.', !isAdmin() ? '<a href="#catalog" class="button">+ Nueva solicitud</a>' : '')}${!isAdmin() ? `<div class="request-cap"><span>${icon('info')} Puede tener hasta <strong>5 solicitudes activas</strong> a la vez.</span><strong>${count()} / 5 utilizadas</strong></div>` : ''}<div class="request-tabs" role="group" aria-label="Filtrar por estado">${[
    ['', 'Todas'],
    ['pending', 'Pendientes'],
    ['approved', 'Aprobadas'],
    ['proposed', 'Fechas alternativas'],
    ['rejected', 'Denegadas'],
  ]
    .map(
      ([key, label]) =>
        `<button class="${(filters.status || '') === key ? 'selected' : ''}" data-action="status-filter" data-id="${key}">${label}<span>${data.requests.filter((r) => !key || r.status === key).length}</span></button>`,
    )
    .join(
      '',
    )}</div><section class="panel"><form class="simple-search-form" id="simple-filters">${search(isAdmin() ? 'Buscar recurso, nombre o carnet' : 'Buscar solicitud o recurso')}<button class="button secondary">Buscar</button></form>${requestsTable(rows)}</section>`;
}
function requestActions(r) {
  let html = button('view', r.id, 'Ver solicitud');
  if (isAdmin()) {
    if (['pending', 'proposed', 'approved'].includes(r.status))
      html += button(
        'review',
        r.id,
        r.status === 'pending' ? 'Revisar' : 'Gestionar',
        'button compact',
      );
    if (r.status === 'approved' && r.type === 'loan') html += button('deliver', r.id, 'Entregar');
    if (r.status === 'approved' && r.type === 'reservation' && r.end < today())
      html += button('finish', r.id, 'Finalizar');
    if (r.status === 'checked_out') html += button('return', r.id, 'Devolver');
  } else {
    if (r.status === 'proposed')
      html += button('proposal', r.id, 'Ver propuesta', 'button compact');
    if (['pending', 'proposed', 'approved'].includes(r.status))
      html += button('edit', r.id, 'Modificar');
    if (['pending', 'approved', 'proposed'].includes(r.status))
      html += button('cancel', r.id, 'Cancelar', 'text-button danger');
  }
  return `<div class="request-actions">${html}</div>`;
}
function requestsTable(rows) {
  return table(
    [
      'Solicitud / recurso',
      ...(isAdmin() ? ['Solicitante'] : []),
      'Fechas solicitadas',
      'Estado',
      'Acciones',
    ],
    rows.map(
      (r) =>
        `<tr><td><small class="code">${e(r.code)}</small><strong>${e(r.title || resource(r.resource_id).name)}</strong><small>${e(resource(r.resource_id).name)} · ${r.type === 'loan' ? 'Préstamo' : 'Reserva'}</small></td>${isAdmin() ? `<td><strong>${e(person(r.user_id)?.name || '')}</strong><small>${e(person(r.user_id)?.carnet || '')}</small></td>` : ''}<td>${rangeLabel(r)}${r.proposal ? `<small class="proposal-date">Propuesta: ${rangeLabel(r.proposal)}</small>` : ''}</td><td>${status(r.status)}${r.note ? `<small class="request-note">${e(r.note)}</small>` : ''}</td><td>${requestActions(r)}</td></tr>`,
    ),
  );
}
function loansView() {
  const rows = data.requests
    .filter((r) => r.type === 'loan' && ['checked_out', 'completed', 'approved'].includes(r.status))
    .sort((a, b) => b.start.localeCompare(a.start));
  return `${heading(isAdmin() ? 'Préstamos y devoluciones' : 'Mis préstamos', isAdmin() ? 'Registre la entrega y la condición de los equipos al recibirlos.' : 'Consulte los equipos a su cargo y las fechas previstas de devolución.')}<div class="loan-summary">${icon('info')}La entrega y la devolución de los equipos las registra el administrador.</div><div class="loan-grid">${
    rows.length
      ? rows
          .map((r) => {
            const eq = resource(r.resource_id);
            return `<article class="panel loan-card"><div class="campus-panel-title"><h2>${r.status === 'checked_out' ? 'Préstamo activo' : r.status === 'approved' ? 'Aprobado · Por entregar' : 'Préstamo finalizado'}</h2>${status(r.status)}</div><div class="loan-identity"><div class="loan-picture">${illustration(eq.category)}</div><div><h3>${e(eq.name)}</h3><span class="code">${e(eq.code)} · ${e(r.code)}</span>${isAdmin() ? `<p>${e(person(r.user_id)?.name)} · ${e(person(r.user_id)?.carnet)}</p>` : ''}</div></div><div class="loan-dates"><div>${icon('calendar')}<span>Entrega<strong>${r.delivered_at ? dateLabel(r.delivered_at) : 'Pendiente de entrega'}</strong></span></div><div>${icon('calendar')}<span>Devolución prevista<strong>${dateLabel(r.end)}</strong></span></div></div>${r.status === 'checked_out' && r.end < today() ? '<p class="loan-overdue">Devolución pendiente · Contacte al administrador.</p>' : ''}${r.returned_at ? `<div class="returned-info">Devuelto el ${dateLabel(r.returned_at)} · ${r.condition === 'damaged' ? 'Con daños' : 'Buena condición'}<small>${e(r.observations)}</small></div>` : ''}${isAdmin() ? `<div class="loan-admin-actions">${r.status === 'checked_out' ? button('return', r.id, 'Registrar devolución', 'button') : r.status === 'approved' ? button('deliver', r.id, 'Registrar entrega', 'button') : ''}</div>` : ''}</article>`;
          })
          .join('')
      : empty('Todavía no hay préstamos registrados.')
  }</div>`;
}
function eventsView() {
  const rows = data.requests.filter(
    (r) =>
      resource(r.resource_id).category === 'events' &&
      (!filters.status || r.status === filters.status),
  );
  return `${heading(isAdmin() ? 'Programación de eventos' : 'Mis eventos', 'Solicite el auditorio, indique la cantidad de asistentes y coordine la fecha.', !isAdmin() ? '<a href="#catalog/events" class="button">+ Programar evento</a>' : '')}<div class="event-info">${icon('events')}<div><strong>Un espacio para sus ideas</strong><p>Los eventos requieren aprobación. La reserva ocupa el espacio durante los días completos seleccionados.</p></div></div><section class="panel"><div class="campus-panel-title"><h2>Eventos solicitados</h2></div>${requestsTable(rows)}</section>`;
}
function cardView(target = profile()) {
  const total = activeCount({ requests: data.requests }, target.id);
  return `${heading('Mi carnet', 'Su identificación dentro de este proyecto para solicitar recursos del campus.')}<div class="card-page"><section class="digital-card"><div class="digital-card-top">${brand()}<span>CARNET DEL PROYECTO</span></div><div class="digital-card-person"><span>${e(target.name[0])}</span><div><h2>${e(target.name)}</h2><p>${e(target.email)}</p><small>USUARIO · RECURSOS DEL CAMPUS</small></div></div><div class="digital-card-number"><span>NÚMERO ÚNICO DE CARNET</span><strong>${e(target.carnet)}</strong></div><div class="digital-card-bottom"><span>${target.active ? '● Carnet habilitado' : '● Carnet deshabilitado'}</span><span>Hasta 5 solicitudes activas</span></div></section><section class="panel card-help"><h2>Un carnet, todos los recursos</h2><p>Use este número para ingresar y consultar sus solicitudes. Su carnet es único y no cambia al cerrar sesión.</p><ul><li>Equipos: computadoras, audífonos y cargadores.</li><li>Espacios: salas, aulas y auditorio.</li><li>Parqueos de emergencia sujetos a revisión.</li></ul><div class="request-cap"><span>Solicitudes activas</span><strong>${total} / 5</strong></div><small>Identificación local del proyecto. No sustituye el carnet oficial de ULACIT.</small></section></div>`;
}
function historyRows() {
  return data.history
    .filter(
      (h) =>
        (!filters.search ||
          `${h.action} ${h.details} ${resource(h.resource_id)?.name} ${person(h.user_id)?.carnet}`
            .toLowerCase()
            .includes(filters.search.toLowerCase())) &&
        (!filters.from || dateFromInstant(h.at) >= filters.from) &&
        (!filters.to || dateFromInstant(h.at) <= filters.to),
    )
    .sort((a, b) => b.at.localeCompare(a.at));
}
function historyView() {
  const rows = historyRows();
  return `${heading(isAdmin() ? 'Historial general' : 'Mi historial', 'Consulte el registro de solicitudes, respuestas, entregas y devoluciones.', '<button class="button secondary" data-action="export">Exportar CSV</button>')}<section class="panel"><form id="history-filters" class="history-filters">${search('Buscar movimiento, recurso o carnet')}<label>Desde<input type="date" name="from" value="${e(filters.from || '')}"></label><label>Hasta<input type="date" name="to" value="${e(filters.to || '')}"></label><button class="button">Filtrar</button></form>${table(
    ['Fecha', 'Movimiento', 'Recurso', ...(isAdmin() ? ['Usuario / carnet'] : []), 'Detalle'],
    rows.map(
      (h) =>
        `<tr><td>${new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeZone: 'America/Costa_Rica' }).format(new Date(h.at))}</td><td><strong>${e(h.action)}</strong></td><td>${e(resource(h.resource_id)?.name || 'Cuenta de usuario')}</td>${isAdmin() ? `<td>${e(person(h.user_id)?.name || '')}<small>${e(person(h.user_id)?.carnet || '')}</small></td>` : ''}<td>${e(h.details) || '—'}</td></tr>`,
    ),
  )}</section>`;
}
function inventoryView() {
  const rows = data.resources.filter(
    (r) =>
      (!filters.category || r.category === filters.category) &&
      `${r.name} ${r.code}`.toLowerCase().includes((filters.search || '').toLowerCase()),
  );
  return `${heading('Inventario de recursos', 'Administre los equipos, espacios y recursos disponibles para solicitar.', button('new-resource', '', '+ Registrar recurso', 'button'))}<section class="panel"><form id="inventory-filters" class="inventory-filters">${search()}${categorySelect()}<button class="button secondary">Filtrar</button></form>${table(
    ['Código', 'Recurso', 'Categoría', 'Ubicación', 'Estado', 'Acciones'],
    rows.map(
      (r) =>
        `<tr><td class="code">${e(r.code)}</td><td><strong>${e(r.name)}</strong>${r.capacity ? `<small>Capacidad: ${r.capacity} personas</small>` : ''}</td><td>${CATEGORY_LABELS[r.category]}</td><td>${e(r.location)}</td><td><span class="resource-state ${r.status === 'available' ? 'free' : 'busy'}">${r.status === 'available' ? 'En servicio' : 'En mantenimiento'}</span></td><td>${button('edit-resource', r.id, 'Editar')}</td></tr>`,
    ),
  )}</section>`;
}
function usersView() {
  const rows = data.profiles.filter((p) =>
    `${p.name} ${p.carnet} ${p.email}`.toLowerCase().includes((filters.search || '').toLowerCase()),
  );
  return `${heading('Usuarios y carnets', 'Cree cuentas de usuario con carnet único y controle su vigencia.', button('new-user', '', '+ Crear usuario', 'button'))}<div class="loan-summary">${icon('card')}Cada nueva cuenta recibe un número de carnet único. Solo los carnets habilitados pueden enviar solicitudes.</div><section class="panel"><form id="simple-filters" class="simple-search-form">${search('Buscar nombre, correo o carnet')}<button class="button secondary">Buscar</button></form>${table(
    ['Usuario', 'Carnet único', 'Rol', 'Estado', 'Acciones'],
    rows.map(
      (p) =>
        `<tr><td><strong>${e(p.name)}</strong><small>${e(p.email)}</small></td><td><span class="carnet-code">${e(p.carnet)}</span></td><td>${p.role === 'admin' ? 'Administrador' : 'Usuario'}</td><td><span class="resource-state ${p.active ? 'free' : 'busy'}">${p.active ? 'Habilitado' : 'Deshabilitado'}</span></td><td>${p.role === 'user' ? button('toggle-user', p.id, p.active ? 'Deshabilitar carnet' : 'Habilitar carnet') : 'Su cuenta'}</td></tr>`,
    ),
  )}</section>`;
}
function showRequestForm(eq, row) {
  const equipment = ['computers', 'headphones', 'chargers'].includes(eq.category);
  modal(
    row ? 'Modificar solicitud' : eq.category === 'events' ? 'Programar evento' : 'Nueva solicitud',
    `<div class="form-resource"><div>${illustration(eq.category)}</div><span><strong>${e(eq.name)}</strong><small>${e(eq.code)} · ${CATEGORY_LABELS[eq.category]}</small></span></div><p class="muted small">Reserve por días completos. Su solicitud será revisada por el administrador.</p>${
      equipment
        ? select(
            'type',
            'Tipo de solicitud',
            [
              ['loan', 'Préstamo de equipo'],
              ['reservation', 'Reserva de equipo'],
            ],
            row?.type || 'loan',
          )
        : ''
    }${eq.category === 'events' ? field('title', 'Nombre del evento', 'text', row?.title || '', 'maxlength="120"') : ''}<div class="form-grid">${field('start', 'Fecha de inicio', 'date', row?.start || filters.start || today(), `min="${today()}"`)}${field('end', 'Fecha final', 'date', row?.end || filters.end || filters.start || today(), `min="${today()}"`)}</div>${eq.capacity ? field('attendees', 'Cantidad de personas', 'number', row?.attendees || 1, `min="1" max="${eq.capacity}"`) : ''}${eq.category === 'parking' ? field('plate', 'Placa del vehículo', 'text', row?.plate || '', 'maxlength="20"') : ''}<label>${eq.category === 'parking' ? 'Motivo de la emergencia' : 'Motivo de la solicitud'}<textarea name="purpose" maxlength="500" required>${e(row?.purpose || '')}</textarea></label><div class="form-footnote">${icon('card')}Su solicitud se registrará con el carnet <strong>${e(profile().carnet)}</strong>.</div>`,
    async (values) =>
      run(
        () => store.saveRequest({ ...values, id: row?.id, resource_id: eq.id }),
        'Solicitud enviada para revisión.',
      ),
  );
  document.querySelector('#modal [type=submit]').textContent = row
    ? 'Guardar cambios'
    : 'Enviar solicitud';
  const startInput = document.querySelector('#modal [name=start]'),
    endInput = document.querySelector('#modal [name=end]');
  startInput.onchange = () => {
    endInput.min = startInput.value;
    if (endInput.value < startInput.value) endInput.value = startInput.value;
  };
}
function reviewForm(row) {
  modal(
    'Revisar solicitud',
    `<div class="review-summary"><strong>${e(resource(row.resource_id).name)}</strong><p>${e(person(row.user_id)?.name)} · ${e(person(row.user_id)?.carnet)}</p><span>${rangeLabel(row)}</span><p>${e(row.purpose)}</p></div>${select('decision', 'Respuesta del administrador', [...(row.status !== 'proposed' ? [['approve', 'Aprobar fechas solicitadas']] : []), ['propose', 'Proponer otras fechas'], ['reject', 'Denegar solicitud']], row.status === 'proposed' ? 'propose' : 'approve')}<div id="proposal-fields" hidden><div class="form-grid">${field('start', 'Nueva fecha de inicio', 'date', row.proposal?.start || row.start, `min="${today()}"`)}${field('end', 'Nueva fecha final', 'date', row.proposal?.end || row.end, `min="${today()}"`)}</div><p class="muted small">El usuario deberá aceptar estas fechas antes de confirmar la reserva.</p></div><label>Mensaje para el usuario<textarea name="note" maxlength="500" placeholder="Indique el motivo o explique la fecha alternativa">${e(row.note)}</textarea></label>`,
    async (values) =>
      run(() => store.review(row.id, values.decision, values), 'Respuesta guardada.'),
  );
  const selectNode = document.querySelector('#modal [name=decision]');
  const change = () => {
    const proposal = selectNode.value === 'propose';
    document.querySelector('#proposal-fields').hidden = !proposal;
    document.querySelectorAll('#proposal-fields input').forEach((i) => (i.disabled = !proposal));
    document.querySelector('#modal [name=note]').required = selectNode.value !== 'approve';
  };
  selectNode.onchange = change;
  change();
  document.querySelector('#modal [type=submit]').textContent = 'Enviar respuesta';
}
function proposalForm(row) {
  modal(
    'Revisar fecha alternativa',
    `<div class="review-summary"><strong>${e(resource(row.resource_id).name)}</strong><p>Su solicitud original: ${rangeLabel(row)}</p></div><div class="proposal-highlight"><span>EL ADMINISTRADOR PROPONE</span><strong>${rangeLabel(row.proposal)}</strong><p>${e(row.proposal.note)}</p></div>${select(
      'answer',
      'Su respuesta',
      [
        ['yes', 'Aceptar la nueva fecha'],
        ['no', 'No aceptar; mantener mi solicitud pendiente'],
      ],
    )}<p class="muted small">La disponibilidad se verificará nuevamente al aceptar. La propuesta aún no aparta el recurso.</p>`,
    async (values) =>
      run(() => store.answerProposal(row.id, values.answer === 'yes'), 'Respuesta registrada.'),
  );
  document.querySelector('#modal [type=submit]').textContent = 'Confirmar respuesta';
}
function resourceForm(eq = {}) {
  modal(
    eq.id ? 'Editar recurso' : 'Registrar recurso',
    `<div class="form-grid">${field('code', 'Código del recurso', 'text', eq.code || '', 'maxlength="40"')}${field('name', 'Nombre', 'text', eq.name || '', 'maxlength="120"')}</div>${select('category', 'Categoría', Object.entries(CATEGORY_LABELS), eq.category || 'computers')}${field('location', 'Ubicación', 'text', eq.location || '', 'maxlength="120"')}<label>Descripción<textarea name="description" maxlength="1000">${e(eq.description || '')}</textarea></label><label>Capacidad del espacio<input name="capacity" type="number" min="0" max="1000" value="${eq.capacity || 0}"><small>Para salas, aulas o eventos. Indique 0 para equipos y parqueos.</small></label>${select(
      'status',
      'Estado',
      [
        ['available', 'En servicio'],
        ['maintenance', 'En mantenimiento'],
      ],
      eq.status || 'available',
    )}`,
    async (values) => run(() => store.saveResource({ ...values, id: eq.id }), 'Recurso guardado.'),
  );
}
function userForm() {
  modal(
    'Crear usuario y carnet',
    `${field('name', 'Nombre completo', 'text', '', 'maxlength="120"')}${field('email', 'Correo electrónico', 'email', '', 'maxlength="254"')}${field('password', 'Contraseña inicial', 'password', '', 'minlength="8" maxlength="128" autocomplete="new-password"')}<div class="notice">Se asignará un carnet único automáticamente y el rol de usuario. No se envían correos externos.</div>`,
    async (values) => {
      const p = await store.createUser(values);
      update();
      toast(`Usuario creado. Carnet: ${p.carnet}`);
    },
  );
}
function detailsModal(row) {
  const eq = resource(row.resource_id);
  const details = data.history
    .filter((h) => h.request_id === row.id)
    .sort((a, b) => a.at.localeCompare(b.at));
  modal(
    `Solicitud ${row.code}`,
    `<div class="review-summary"><strong>${e(row.title || eq.name)}</strong><p>${e(eq.name)} · ${e(eq.code)}</p>${status(row.status)}<p>${rangeLabel(row)}</p><p>${e(row.purpose)}</p>${row.attendees ? `<p>Personas: ${row.attendees}</p>` : ''}${row.plate ? `<p>Placa: ${e(row.plate)}</p>` : ''}${row.note ? `<p>Respuesta: ${e(row.note)}</p>` : ''}${row.proposal ? `<div class="notice">Fecha alternativa: ${rangeLabel(row.proposal)}</div>` : ''}</div><h3 class="timeline-heading">Seguimiento</h3><ol class="request-timeline">${details.map((h) => `<li><strong>${e(h.action)}</strong><small>${e(h.details)}</small></li>`).join('')}</ol>`,
    async () => {},
  );
  document.querySelector('#modal [type=submit]').hidden = true;
}
function bind() {
  root.querySelectorAll('a[href^="#"]').forEach(
    (a) =>
      (a.onclick = (event) => {
        event.preventDefault();
        hashNavigate(a.getAttribute('href').slice(1));
      }),
  );
  root.querySelectorAll('[data-action]').forEach(
    (b) =>
      (b.onclick = () => {
        try {
          action(b.dataset.action, b.dataset.id);
        } catch (error) {
          toast(error.message, true);
        }
      }),
  );
  document.querySelector('#catalog-filters')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (values.start || values.end || values.onlyAvailable) {
        if (!values.start || !values.end)
          throw new Error('Complete ambas fechas para consultar disponibilidad.');
        validateDates(values.start, values.end);
      }
      filters = { ...filters, ...values, onlyAvailable: Boolean(values.onlyAvailable) };
      render();
    } catch (error) {
      toast(error.message, true);
    }
  });
  for (const id of ['simple-filters', 'inventory-filters', 'history-filters'])
    document.querySelector(`#${id}`)?.addEventListener('submit', (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(event.currentTarget));
      if (values.from && values.to && values.from > values.to) {
        toast('La fecha final no puede ser anterior a la inicial.', true);
        return;
      }
      filters = { ...filters, ...values };
      render();
    });
}
function action(key, id) {
  if (key === 'export') {
    const rows = [
      ['Fecha', 'Movimiento', 'Recurso', 'Carnet', 'Detalle'],
      ...historyRows().map((h) => [
        dateFromInstant(h.at),
        h.action,
        resource(h.resource_id)?.name || 'Cuenta de usuario',
        person(h.user_id)?.carnet || '',
        h.details,
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map((value) => {
            let text = String(value || '');
            if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
            return '"' + text.replaceAll('"', '""') + '"';
          })
          .join(','),
      )
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'historial-ulacit.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const row = data.requests.find((r) => r.id === id),
    eq = data.resources.find((r) => r.id === id);
  if (key === 'logout') {
    store.signOut();
    document.querySelector('#modal').close();
    history.replaceState(null, '', location.pathname);
    login();
    return;
  }
  if (key === 'menu') {
    menuOpen = !menuOpen;
    render();
    return;
  }
  if (key === 'category') {
    filters.category = id;
    history.pushState(null, '', `#catalog${id ? '/' + id : ''}`);
    render();
    return;
  }
  if (key === 'status-filter') {
    filters.status = id;
    render();
    return;
  }
  if (key === 'request') {
    showRequestForm(eq);
    return;
  }
  if (key === 'edit') {
    showRequestForm(resource(row.resource_id), row);
    return;
  }
  if (key === 'review') {
    reviewForm(row);
    return;
  }
  if (key === 'proposal') {
    proposalForm(row);
    return;
  }
  if (key === 'view') {
    detailsModal(row);
    return;
  }
  if (key === 'new-resource') {
    resourceForm();
    return;
  }
  if (key === 'edit-resource') {
    resourceForm(eq);
    return;
  }
  if (key === 'new-user') {
    userForm();
    return;
  }
  if (key === 'detail') {
    modal(
      eq.name,
      `<div class="detail-illustration">${illustration(eq.category)}</div><p>${e(eq.description)}</p><p>${icon('pin')} ${e(eq.location)}</p>${eq.capacity ? `<p>Capacidad: ${eq.capacity} personas</p>` : ''}<div class="notice">Solicitudes por días completos, sujetas a aprobación. ${eq.status === 'maintenance' ? 'Recurso en mantenimiento.' : ''}</div>`,
      async () => {},
    );
    document.querySelector('#modal [type=submit]').hidden = true;
    return;
  }
  if (key === 'cancel') {
    modal(
      'Cancelar solicitud',
      `<p>¿Desea cancelar la solicitud de <strong>${e(resource(row.resource_id).name)}</strong>?</p><p class="muted">El registro y sus movimientos se conservarán en el historial.</p>`,
      async () => run(() => store.cancel(id), 'Solicitud cancelada.'),
    );
    document.querySelector('#modal [type=submit]').textContent = 'Cancelar solicitud';
    return;
  }
  if (key === 'deliver') {
    modal(
      'Registrar entrega',
      `<div class="notice">${e(resource(row.resource_id).name)} · ${rangeLabel(row)}</div>${field('responsible', 'Persona que recibe el equipo', 'text', person(row.user_id)?.name || '', 'maxlength="120"')}`,
      async (v) => run(() => store.deliver(id, v.responsible), 'Entrega registrada.'),
    );
    return;
  }
  if (key === 'return' || key === 'finish') {
    modal(
      key === 'return' ? 'Registrar devolución' : 'Finalizar reserva',
      `<div class="notice">${e(resource(row.resource_id).name)}</div>${
        key === 'return'
          ? select('condition', 'Condición del equipo', [
              ['good', 'Buena condición'],
              ['damaged', 'Con daños'],
            ])
          : ''
      }<label>Observaciones<textarea name="observations" maxlength="1000"></textarea></label>${key === 'return' ? '<p class="muted small">Si registra daños, describa el problema en Observaciones. El recurso pasará a mantenimiento.</p>' : ''}`,
      async (v) =>
        run(() => store.finish(id, v.condition || 'good', v.observations), 'Registro finalizado.'),
    );
    return;
  }
  if (key === 'toggle-user') {
    const p = person(id);
    modal(
      p.active ? 'Deshabilitar carnet' : 'Habilitar carnet',
      `<p>${e(p.name)} · <strong>${e(p.carnet)}</strong></p><p>${p.active ? 'No podrá iniciar sesión ni crear nuevas solicitudes. Sus registros se conservarán.' : 'Podrá iniciar sesión y enviar solicitudes nuevamente.'}</p>`,
      async () => run(() => store.setUserActive(id, !p.active), 'Vigencia del carnet actualizada.'),
    );
  }
}
function hashNavigate(hash) {
  navigate(hash);
}
window.addEventListener('popstate', () => {
  if (data && location.hash !== '#main') navigate(location.hash, false);
});
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY && data) {
    try {
      if (!store.session()) {
        document.querySelector('#modal').close();
        login('Su carnet se deshabilitó o la sesión terminó.');
      } else update();
    } catch (error) {
      document.querySelector('#modal').close();
      login(error.message);
    }
  }
});
try {
  store = createCampusStore();
  await store.init();
  if (store.session()) {
    data = store.load();
    navigate(location.hash || 'home', false);
  } else login();
} catch (error) {
  root.innerHTML = `<main id="main" class="startup-error"><h1>No se pudo abrir el portal local</h1><p>${e(error.message)}</p><p>Compruebe que el navegador permita almacenamiento local y abra el sitio desde localhost. No se han borrado datos existentes.</p></main>`;
}

// Volver al acceso cuando vence la sesión local, sin borrar solicitudes.
setInterval(() => {
  if (!data || !store) return;
  try {
    if (!store.session()) {
      document.querySelector('#modal').close();
      login('La sesión terminó. Inicie sesión nuevamente.');
    }
  } catch (error) {
    login(error.message);
  }
}, 15000);
