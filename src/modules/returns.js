import { modal, select, toast, escape } from '../lib/ui.js';
export function returnForm(context, loan) {
  modal(
    'Registrar devolución',
    `<div class="notice">${escape(context.equipmentName(loan.equipment_id))}</div>
    ${select('condition', 'Condición de devolución', [
      ['good', 'Buena'],
      ['damaged', 'Con daños'],
    ])}
    <label>Observaciones<textarea name="observations" maxlength="1000" placeholder="Accesorios recibidos, daños u otras observaciones"></textarea></label>
    <p class="muted">Si registra daños, el equipo pasará a mantenimiento.</p>`,
    async (values) => {
      await context.api.returnLoan(loan.id, values.condition, values.observations);
      await context.refresh();
      toast('Devolución registrada.');
    },
  );
}
