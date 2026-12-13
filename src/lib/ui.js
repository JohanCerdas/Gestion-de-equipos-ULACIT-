export const escape = (value = '') =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const labels = {
  available: 'Disponible',
  maintenance: 'En mantenimiento',
  reserved: 'Reservada',
  cancelled: 'Cancelada',
  checked_out: 'Entregada',
  completed: 'Completada',
  active: 'Activo',
  returned: 'Devuelto',
  user: 'Usuario',
  admin: 'Administrador',
  good: 'Buena',
  damaged: 'Con daños',
};
export const label = (value) => labels[value] || value;
export const badge = (value) =>
  `<span class="badge ${escape(value)}">${escape(label(value))}</span>`;
export function toast(message, error = false) {
  const node = document.querySelector('#toast');
  node.textContent = message;
  node.className = `show ${error ? 'error' : ''}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (node.className = ''), 6000);
}
export function modal(title, body, onSubmit) {
  const dialog = document.querySelector('#modal');
  const opener = document.activeElement;
  dialog.onclose = () => {
    if (opener?.isConnected) opener.focus();
    else document.querySelector('#main')?.focus();
  };
  dialog.innerHTML = `<form><div class="modal-heading"><h2 id="modal-title">${escape(title)}</h2><button type="button" class="icon-button" data-close aria-label="Cerrar">×</button></div>${body}<p class="form-error" role="alert"></p><footer><button type="button" class="button secondary" data-close>Volver</button><button class="button" type="submit">Guardar</button></footer></form>`;
  dialog.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => dialog.close()));
  dialog.querySelector('form').onsubmit = async (event) => {
    event.preventDefault();
    const button = dialog.querySelector('[type=submit]');
    button.disabled = true;
    const form = event.currentTarget;
    dialog.querySelector('.form-error').textContent = '';
    try {
      await onSubmit(Object.fromEntries(new FormData(form)));
      dialog.close();
    } catch (error) {
      const notice = dialog.querySelector('.form-error');
      notice.textContent = error.message;
      notice.setAttribute('tabindex', '-1');
      notice.focus();
    } finally {
      button.disabled = false;
    }
  };
  dialog.showModal();
}
export const empty = (message = 'No hay registros para mostrar.') =>
  `<div class="empty"><span aria-hidden="true">—</span><p>${escape(message)}</p></div>`;
export const field = (name, title, type = 'text', value = '', extra = '') =>
  `<label>${title}<input name="${name}" type="${type}" value="${escape(value)}" ${extra} required></label>`;
export const select = (name, title, options, current = '') =>
  `<label>${title}<select name="${name}" aria-label="${escape(title)}" required>${options.map(([value, text]) => `<option value="${escape(value)}" ${value === current ? 'selected' : ''}>${escape(text)}</option>`).join('')}</select></label>`;
export const table = (headers, rows) =>
  rows.length
    ? `<div class="table-wrap" tabindex="0" role="region" aria-label="Tabla de registros; puede desplazarse horizontalmente"><table><thead><tr>${headers.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
    : empty();
