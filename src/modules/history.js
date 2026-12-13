import { table, escape, label } from '../lib/ui.js';
import { formatDate } from '../lib/dates.js';
export function historyView(context, filters) {
  const rows = context.data.history
    .filter((row) => {
      const haystack =
        `${row.action} ${row.details} ${context.equipmentName(row.equipment_id)} ${context.personName(row.user_id)} ${context.personName(row.actor_id)}`.toLowerCase();
      return (
        (!filters.search || haystack.includes(filters.search.toLowerCase())) &&
        (!filters.action || row.action === filters.action) &&
        (!filters.from ||
          Date.parse(row.created_at) >= Date.parse(`${filters.from}T00:00:00-06:00`)) &&
        (!filters.to ||
          Date.parse(row.created_at) <= Date.parse(`${filters.to}T23:59:59.999-06:00`))
      );
    })
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return table(
    [
      'Fecha',
      'Movimiento',
      'Equipo',
      ...(context.admin ? ['Usuario', 'Registrado por'] : []),
      'Detalle',
    ],
    rows.map(
      (r) =>
        `<tr><td>${formatDate(r.created_at)}</td><td><strong>${escape(r.action)}</strong></td><td>${escape(context.equipmentName(r.equipment_id))}</td>${context.admin ? `<td>${escape(context.personName(r.user_id))}</td><td>${escape(context.personName(r.actor_id))}</td>` : ''}<td>${escape(label(r.details)) || '—'}</td></tr>`,
    ),
  );
}
