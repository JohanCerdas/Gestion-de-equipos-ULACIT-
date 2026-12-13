import { overlaps, validatePeriod } from '../lib/dates.js';

export function createDemo() {
  const now = Date.now();
  const date = (hours) => new Date(now + hours * 3600000).toISOString();
  const state = {
    profiles: [
      { id: 'demo-user', full_name: 'Andrea Vargas', role: 'user' },
      { id: 'demo-admin', full_name: 'Daniel Solís', role: 'admin' },
      { id: 'demo-other', full_name: 'Gabriel Mora', role: 'user' },
    ],
    equipment: [
      [
        'eq1',
        'UL-LAP-001',
        'Laptop Dell Latitude',
        'Computadoras',
        'Laboratorio de tecnología',
        '16 GB RAM · Cargador incluido',
        'available',
      ],
      [
        'eq2',
        'UL-PRO-001',
        'Proyector Epson',
        'Audiovisuales',
        'Biblioteca',
        'HDMI · Control remoto incluido',
        'available',
      ],
      [
        'eq3',
        'UL-CAM-001',
        'Cámara Canon EOS',
        'Audiovisuales',
        'Laboratorio de medios',
        'Lente 18–55 mm · Estuche incluido',
        'available',
      ],
      [
        'eq4',
        'UL-TAB-001',
        'Tableta Samsung',
        'Tabletas',
        'Biblioteca',
        'Pantalla de 11 pulgadas · Cargador incluido',
        'available',
      ],
      [
        'eq5',
        'UL-MIC-001',
        'Micrófono de conferencia',
        'Audio',
        'Laboratorio de medios',
        'Conexión USB · Base incluida',
        'available',
      ],
      [
        'eq6',
        'UL-LAP-002',
        'Laptop Lenovo ThinkPad',
        'Computadoras',
        'Soporte técnico',
        'Revisión de batería',
        'maintenance',
      ],
    ].map(([id, code, name, category, location, description, status]) => ({
      id,
      code,
      name,
      category,
      location,
      description,
      status,
    })),
    reservations: [
      {
        id: 'res1',
        equipment_id: 'eq1',
        user_id: 'demo-user',
        starts_at: date(24),
        ends_at: date(27),
        purpose: 'Presentación de proyecto',
        status: 'reserved',
      },
      {
        id: 'res2',
        equipment_id: 'eq2',
        user_id: 'demo-user',
        starts_at: date(-1),
        ends_at: date(3),
        purpose: 'Trabajo en clase',
        status: 'checked_out',
      },
      {
        id: 'res3',
        equipment_id: 'eq3',
        user_id: 'demo-other',
        starts_at: date(-1),
        ends_at: date(2),
        purpose: 'Producción audiovisual',
        status: 'reserved',
      },
    ],
    loans: [
      {
        id: 'loan1',
        reservation_id: 'res2',
        equipment_id: 'eq2',
        user_id: 'demo-user',
        delivered_by: 'demo-admin',
        responsible: 'Andrea Vargas',
        delivered_at: date(-1),
        due_at: date(3),
        returned_at: null,
      },
    ],
    history: [
      {
        id: 'hist1',
        user_id: 'demo-user',
        actor_id: 'demo-admin',
        equipment_id: 'eq2',
        reservation_id: 'res2',
        action: 'Equipo entregado',
        details: 'Andrea Vargas',
        created_at: date(-1),
      },
    ],
  };
  let profile;
  const id = () => crypto.randomUUID();
  const admin = () => {
    if (profile?.role !== 'admin') throw new Error('Se requiere un administrador.');
  };
  const own = (row) => {
    if (!row || !profile || (row.user_id !== profile.id && profile.role !== 'admin'))
      throw new Error('No tiene permiso.');
  };
  const log = (action, row, details = '') =>
    state.history.unshift({
      id: id(),
      action,
      details,
      user_id: row.user_id || profile.id,
      actor_id: profile.id,
      equipment_id: row.equipment_id || row.id,
      reservation_id: row.equipment_id ? row.id : null,
      created_at: new Date().toISOString(),
    });
  const equipment = (eq) => {
    const row = state.equipment.find((e) => e.id === eq);
    if (!row) throw new Error('Equipo no encontrado.');
    return row;
  };
  const canReserve = (eq, start, end, exclude) =>
    equipment(eq).status === 'available' &&
    !state.reservations.some(
      (r) =>
        r.id !== exclude &&
        r.equipment_id === eq &&
        ['reserved', 'checked_out'].includes(r.status) &&
        overlaps(start, end, r.starts_at, r.ends_at),
    ) &&
    !state.loans.some((l) => l.equipment_id === eq && !l.returned_at);
  return {
    demo: true,
    async signIn(role) {
      profile = state.profiles.find((p) => p.role === role);
      return { ...profile };
    },
    async session() {
      return profile ? { ...profile } : null;
    },
    async signOut() {
      profile = null;
    },
    async load() {
      if (!profile) throw new Error('Inicie sesión.');
      const visible = (rows) =>
        rows.filter((r) => profile.role === 'admin' || r.user_id === profile.id);
      return structuredClone({
        equipment: state.equipment,
        reservations: visible(state.reservations),
        loans: visible(state.loans),
        history: visible(state.history),
        profiles: state.profiles.filter((p) => profile.role === 'admin' || p.id === profile.id),
      });
    },
    async availability(start, end, exclude = null) {
      validatePeriod(start, end);
      return state.equipment.map((e) => ({
        equipment_id: e.id,
        available: canReserve(e.id, start, end, exclude),
      }));
    },
    async saveEquipment(values) {
      admin();
      if (state.equipment.some((e) => e.code === values.code && e.id !== values.id))
        throw new Error('El código ya existe.');
      if (
        values.status === 'maintenance' &&
        state.loans.some((l) => l.equipment_id === values.id && !l.returned_at)
      )
        throw new Error('Registre primero la devolución del equipo.');
      const row = values.id ? equipment(values.id) : { id: id() };
      Object.assign(row, values, { id: row.id });
      if (!values.id) state.equipment.push(row);
      log('Equipo actualizado', row, values.status);
    },
    async saveReservation(values) {
      validatePeriod(values.starts_at, values.ends_at);
      if (!profile) throw new Error('Inicie sesión.');
      let row = values.id && state.reservations.find((r) => r.id === values.id);
      if (values.id) {
        own(row);
        if (row.status !== 'reserved' || Date.parse(row.starts_at) <= Date.now())
          throw new Error('Solo puede modificar reservas pendientes y futuras.');
        if (row.equipment_id !== values.equipment_id)
          throw new Error('Cancele y cree otra reserva para cambiar de equipo.');
      }
      if (!canReserve(values.equipment_id, values.starts_at, values.ends_at, values.id))
        throw new Error('El equipo no está disponible en ese horario.');
      if (!row) {
        row = { id: id(), user_id: profile.id, status: 'reserved' };
        state.reservations.push(row);
      }
      Object.assign(row, values, { id: row.id });
      log(values.id ? 'Reserva modificada' : 'Reserva creada', row);
    },
    async cancelReservation(resId) {
      const row = state.reservations.find((r) => r.id === resId);
      own(row);
      if (row.status !== 'reserved') throw new Error('La reserva ya no se puede cancelar.');
      if (Date.parse(row.starts_at) <= Date.now() && profile.role !== 'admin')
        throw new Error('La reserva ya comenzó; contacte a un administrador.');
      row.status = 'cancelled';
      log('Reserva cancelada', row);
    },
    async deliverLoan(resId, responsible) {
      admin();
      const row = state.reservations.find((r) => r.id === resId);
      if (
        !row ||
        row.status !== 'reserved' ||
        Date.parse(row.starts_at) > Date.now() ||
        Date.parse(row.ends_at) <= Date.now()
      )
        throw new Error('La entrega debe realizarse dentro del horario reservado.');
      if (equipment(row.equipment_id).status === 'maintenance')
        throw new Error('El equipo está en mantenimiento.');
      if (state.loans.some((l) => l.equipment_id === row.equipment_id && !l.returned_at))
        throw new Error('El equipo ya tiene un préstamo activo.');
      state.loans.push({
        id: id(),
        reservation_id: row.id,
        equipment_id: row.equipment_id,
        user_id: row.user_id,
        responsible,
        delivered_by: profile.id,
        delivered_at: new Date().toISOString(),
        due_at: row.ends_at,
        returned_at: null,
      });
      row.status = 'checked_out';
      log('Equipo entregado', row, responsible);
    },
    async returnLoan(loanId, condition, observations) {
      admin();
      const row = state.loans.find((l) => l.id === loanId);
      if (!row || row.returned_at) throw new Error('La devolución ya fue registrada.');
      if (!['good', 'damaged'].includes(condition))
        throw new Error('Indique la condición del equipo.');
      Object.assign(row, {
        returned_at: new Date().toISOString(),
        condition,
        observations,
        returned_by: profile.id,
      });
      const reservation = state.reservations.find((r) => r.id === row.reservation_id);
      reservation.status = 'completed';
      if (condition === 'damaged') equipment(row.equipment_id).status = 'maintenance';
      log('Equipo devuelto', reservation, `${condition}: ${observations}`);
    },
    async setRole(userId, role) {
      admin();
      if (userId === profile.id) throw new Error('No puede modificar su propio rol.');
      if (!['user', 'admin'].includes(role)) throw new Error('Rol inválido.');
      const target = state.profiles.find((p) => p.id === userId);
      if (!target) throw new Error('Usuario no encontrado.');
      target.role = role;
      state.history.unshift({
        id: id(),
        user_id: userId,
        actor_id: profile.id,
        action: 'Rol actualizado',
        details: role,
        created_at: new Date().toISOString(),
      });
    },
  };
}
