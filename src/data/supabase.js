import { createClient } from '@supabase/supabase-js';

function friendly(error) {
  if (error.code === '23P01') return new Error('El equipo ya está reservado en ese horario.');
  if (error.code === '23505')
    return new Error('Ya existe un registro con ese código o un préstamo activo.');
  if (error.code === '23514')
    return new Error('Revise los campos: hay un valor inválido o demasiado largo.');
  if (error.message === 'Invalid login credentials')
    return new Error('Correo o contraseña incorrectos.');
  if (error.message?.includes('Failed to fetch'))
    return new Error('No se pudo conectar. Revise su conexión e inténtelo de nuevo.');
  return new Error(error.message || 'No se pudo completar la operación.');
}
export function createSupabase(config) {
  const client = createClient(config.supabaseUrl, config.supabaseKey);
  const result = async (operation) => {
    const { data, error } = await operation;
    if (error) throw friendly(error);
    return data;
  };
  const rpc = (name, params) => result(client.rpc(name, params));
  const allRows = async (table) => {
    const rows = [];
    for (let offset = 0; ; offset += 500) {
      let query = client.from(table).select('*');
      if (table === 'history') query = query.order('created_at', { ascending: false });
      const page = await result(query.order('id').range(offset, offset + 499));
      rows.push(...page);
      if (page.length < 500) return rows;
    }
  };
  const currentProfile = async () => {
    const { data, error } = await client.auth.getSession();
    if (error) throw friendly(error);
    if (!data.session) return null;
    const row = await result(
      client.from('profiles').select('*').eq('id', data.session.user.id).single(),
    );
    if (!row) throw new Error('Su cuenta no tiene perfil. Contacte al administrador.');
    return row;
  };
  return {
    demo: false,
    async signIn(email, password) {
      await result(client.auth.signInWithPassword({ email, password }));
      return currentProfile();
    },
    session: currentProfile,
    async signOut() {
      await result(client.auth.signOut());
    },
    onSignedOut(callback) {
      client.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') callback();
      });
    },
    async load() {
      const tables = ['equipment', 'reservations', 'loans', 'history', 'profiles'];
      const rows = await Promise.all(tables.map(allRows));
      return Object.fromEntries(tables.map((table, index) => [table, rows[index]]));
    },
    availability: (start, end, exclude = null) =>
      rpc('availability', { p_start: start, p_end: end, p_exclude: exclude }),
    saveEquipment: (v) =>
      rpc('save_equipment', {
        p_id: v.id || null,
        p_code: v.code,
        p_name: v.name,
        p_category: v.category,
        p_location: v.location,
        p_description: v.description,
        p_status: v.status,
      }),
    saveReservation: (v) =>
      rpc('save_reservation', {
        p_id: v.id || null,
        p_equipment: v.equipment_id,
        p_start: v.starts_at,
        p_end: v.ends_at,
        p_purpose: v.purpose,
      }),
    cancelReservation: (id) => rpc('cancel_reservation', { p_id: id }),
    deliverLoan: (id, responsible) =>
      rpc('deliver_loan', { p_reservation: id, p_responsible: responsible }),
    returnLoan: (id, condition, observations) =>
      rpc('return_loan', { p_loan: id, p_condition: condition, p_observations: observations }),
    setRole: (id, role) => rpc('set_user_role', { p_user: id, p_role: role }),
  };
}
