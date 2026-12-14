import { table, escape, badge } from '../lib/ui.js';
import { formatDate } from '../lib/dates.js';
export function loansView(context, activeOnly = false) {
  const loans = context.data.loans
    .filter((l) => !activeOnly || !l.returned_at)
    .sort((a, b) => Date.parse(b.delivered_at) - Date.parse(a.delivered_at));
  return table(
    [
      'Equipo',
      ...(context.admin ? ['Usuario'] : []),
      'Entrega',
      'Devolución prevista',
      'Estado',
      'Recepción / observaciones',
      ...(context.admin ? ['Acciones'] : []),
    ],
    loans.map(
      (l) =>
        `<tr><td><strong>${escape(context.equipmentName(l.equipment_id))}</strong><small>Recibido por ${escape(l.responsible)}</small></td>${context.admin ? `<td>${escape(context.personName(l.user_id))}</td>` : ''}<td>${formatDate(l.delivered_at)}</td><td>${formatDate(l.due_at)}${!l.returned_at && Date.parse(l.due_at) < Date.now() ? '<small class="overdue">Devolución pendiente</small>' : ''}</td><td>${badge(l.returned_at ? 'returned' : 'active')}</td><td>${l.returned_at ? `${formatDate(l.returned_at)}<small>${escape(l.condition === 'good' ? 'Buena' : 'Con daños')} · ${escape(l.observations || 'Sin observaciones')}</small>` : '—'}</td>${context.admin ? `<td>${!l.returned_at ? `<button class="text-button" data-return="${l.id}">Devolver</button>` : '—'}</td>` : ''}</tr>`,
    ),
  );
}
