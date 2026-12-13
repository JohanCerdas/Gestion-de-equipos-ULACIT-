export const ZONE = 'America/Costa_Rica';
export function formatDate(value) {
  return new Intl.DateTimeFormat('es-CR', {
    timeZone: ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
export function localInput(value = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(value))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
export function toISO(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
    throw new Error('Ingrese una fecha y hora válidas.');
  const date = new Date(`${value}:00-06:00`);
  if (!Number.isFinite(date.getTime()) || localInput(date) !== value)
    throw new Error('Ingrese una fecha y hora válidas.');
  return date.toISOString();
}
export function validatePeriod(start, end, now = Date.now()) {
  if (
    !Number.isFinite(Date.parse(start)) ||
    !Number.isFinite(Date.parse(end)) ||
    Date.parse(end) <= Date.parse(start)
  )
    throw new Error('La fecha final debe ser posterior al inicio.');
  if (Date.parse(start) < now) throw new Error('No se permiten reservas en el pasado.');
}
export const overlaps = (a, b, c, d) =>
  Date.parse(a) < Date.parse(d) && Date.parse(c) < Date.parse(b);
