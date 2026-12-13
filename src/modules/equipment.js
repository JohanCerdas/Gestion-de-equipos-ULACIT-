import { modal, field, select, escape, toast } from '../lib/ui.js';
export function equipmentForm(context, equipment = {}) {
  modal(
    equipment.id ? 'Editar equipo' : 'Registrar equipo',
    `
    <div class="form-grid">${field('code', 'Código de inventario', 'text', equipment.code, 'maxlength="40"')}${field('name', 'Nombre', 'text', equipment.name, 'maxlength="120"')}${field('category', 'Categoría', 'text', equipment.category, 'maxlength="60"')}${field('location', 'Ubicación', 'text', equipment.location, 'maxlength="120"')}</div>
    <label>Descripción<textarea name="description" maxlength="1000">${escape(equipment.description)}</textarea></label>
    ${select(
      'status',
      'Estado',
      [
        ['available', 'Disponible'],
        ['maintenance', 'En mantenimiento'],
      ],
      equipment.status,
    )}
    <p class="muted">El mantenimiento impide nuevas reservas y entregas. Las reservas existentes se conservan para su gestión.</p>`,
    async (values) => {
      await context.api.saveEquipment({ ...values, id: equipment.id });
      await context.refresh();
      toast('Equipo guardado.');
    },
  );
}
