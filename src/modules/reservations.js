import { modal, field, escape, toast } from '../lib/ui.js';
import { localInput, toISO, validatePeriod, formatDate } from '../lib/dates.js';

export function reservationForm(context, equipmentId, reservation = null) {
  const { api, data, refresh } = context;
  const equipment = data.equipment.find((e) => e.id === equipmentId);
  modal(
    reservation ? 'Modificar reserva' : 'Nueva reserva',
    `
    <div class="notice">${escape(equipment.name)} · ${escape(equipment.code)}</div>
    <p class="muted">Horario de Costa Rica (UTC−6). La disponibilidad se confirma al guardar.</p>
    <div class="form-grid">${field('start', 'Inicio', 'datetime-local', reservation ? localInput(reservation.starts_at) : context.period?.start || '', `min="${localInput()}"`)}${field('end', 'Finalización', 'datetime-local', reservation ? localInput(reservation.ends_at) : context.period?.end || '', `min="${localInput()}"`)}</div>
    <label>Motivo de la reserva<textarea name="purpose" maxlength="500" required>${escape(reservation?.purpose || '')}</textarea></label>`,
    async (values) => {
      const start = toISO(values.start),
        end = toISO(values.end);
      validatePeriod(start, end);
      await api.saveReservation({
        id: reservation?.id,
        equipment_id: equipmentId,
        starts_at: start,
        ends_at: end,
        purpose: values.purpose.trim(),
      });
      await refresh();
      toast('Reserva guardada correctamente.');
    },
  );
}
export function cancelReservation(context, reservation) {
  modal(
    'Cancelar reserva',
    `<p>¿Desea cancelar la reserva de <strong>${escape(context.equipmentName(reservation.equipment_id))}</strong> para el ${formatDate(reservation.starts_at)}?</p><p class="muted">El registro se conservará en su historial.</p>`,
    async () => {
      await context.api.cancelReservation(reservation.id);
      await context.refresh();
      toast('Reserva cancelada.');
    },
  );
}
export function deliverForm(context, reservation) {
  modal(
    'Registrar entrega',
    `<div class="notice">${escape(context.equipmentName(reservation.equipment_id))}</div><p>Devolución prevista: ${formatDate(reservation.ends_at)}</p>${field('responsible', 'Nombre de quien recibe el equipo', 'text', context.personName(reservation.user_id), 'maxlength="120"')}`,
    async (values) => {
      await context.api.deliverLoan(reservation.id, values.responsible.trim());
      await context.refresh();
      toast('Entrega registrada.');
    },
  );
}
