export const ACTIVE = ['pending', 'approved', 'proposed', 'checked_out'];
export const EQUIPMENT = ['computers', 'headphones', 'chargers'];
export const STATE_LABELS = {
  pending: 'Pendiente',
  approved: 'Aprobada',
  proposed: 'Fecha alternativa',
  rejected: 'Denegada',
  cancelled: 'Cancelada',
  checked_out: 'En préstamo',
  completed: 'Finalizada',
};
export const CATEGORY_LABELS = {
  computers: 'Computadoras',
  headphones: 'Audífonos',
  chargers: 'Cargadores',
  rooms: 'Salas',
  classrooms: 'Aulas',
  events: 'Eventos',
  parking: 'Parqueos de emergencia',
};
export const dateFromInstant = (value) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Costa_Rica',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
export const today = () => dateFromInstant(new Date());
export function addDays(days, value = today()) {
  const d = new Date(`${value}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function dateLabel(value) {
  return new Intl.DateTimeFormat('es-CR', {
    dateStyle: 'medium',
    timeZone: 'America/Costa_Rica',
  }).format(new Date(`${value}T12:00:00Z`));
}
export const rangeLabel = (row) =>
  row.start === row.end ? dateLabel(row.start) : `${dateLabel(row.start)} — ${dateLabel(row.end)}`;
export function validateDates(start, end, current = today()) {
  for (const date of [start, end]) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date || '') ||
      !Number.isFinite(Date.parse(`${date}T12:00:00Z`)) ||
      new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date
    )
      throw new Error('Ingrese fechas válidas.');
  }
  if (start < current) throw new Error('No se pueden solicitar fechas en el pasado.');
  if (end < start) throw new Error('La fecha final no puede ser anterior a la inicial.');
}
export const intersects = (a, b) => a.start <= b.end && b.start <= a.end;
export function available(state, resourceId, period, exclude) {
  return (
    state.resources.some((r) => r.id === resourceId && r.status === 'available') &&
    !state.requests.some(
      (r) =>
        r.id !== exclude &&
        r.resource_id === resourceId &&
        (r.status === 'checked_out' || (r.status === 'approved' && intersects(r, period))),
    )
  );
}
export function activeCount(state, userId) {
  return state.requests.filter((r) => r.user_id === userId && ACTIVE.includes(r.status)).length;
}
export function requiredText(value, title, max = 500) {
  const text = String(value || '').trim();
  if (!text || text.length > max)
    throw new Error(`${title}: complete el campo (máximo ${max} caracteres).`);
  return text;
}
export function validateDetails(resource, input) {
  const purpose = requiredText(input.purpose, 'Motivo');
  const details = { purpose, title: '', attendees: null, plate: '' };
  if (resource.category === 'events')
    details.title = requiredText(input.title, 'Nombre del evento', 120);
  if (resource.capacity) {
    const attendees = Number(input.attendees);
    if (!Number.isInteger(attendees) || attendees < 1 || attendees > resource.capacity)
      throw new Error(`La cantidad de personas debe estar entre 1 y ${resource.capacity}.`);
    details.attendees = attendees;
  }
  if (resource.category === 'parking') {
    details.plate = requiredText(input.plate, 'Placa del vehículo', 20).toUpperCase();
    if (purpose.length < 10)
      throw new Error('Explique el motivo de emergencia con al menos 10 caracteres.');
  }
  return details;
}
export function validateRequestForResource(resource, row) {
  if (row.type === 'loan' && !EQUIPMENT.includes(resource.category))
    throw new Error('Este recurso no admite préstamos.');
  return validateDetails(resource, row);
}
