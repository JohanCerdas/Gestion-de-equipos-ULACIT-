// Verifica la estructura antes de usarla; nunca reinicia ni sobrescribe datos dañados.
export function parseState(raw) {
  try {
    const state = JSON.parse(raw);
    const arrays = ['profiles', 'resources', 'requests', 'history'];
    if (state?.version !== 1 || arrays.some((key) => !Array.isArray(state[key]))) throw new Error();
    for (const key of arrays) {
      if (
        state[key].some((row) => !row || typeof row.id !== 'string') ||
        new Set(state[key].map((row) => row.id)).size !== state[key].length
      )
        throw new Error();
    }
    const users = new Set(state.profiles.map((p) => p.id)),
      resources = new Set(state.resources.map((r) => r.id));
    if (
      new Set(state.profiles.map((p) => p.carnet)).size !== state.profiles.length ||
      state.profiles.some(
        (p) =>
          typeof p.name !== 'string' ||
          !p.name.trim() ||
          typeof p.email !== 'string' ||
          typeof p.carnet !== 'string' ||
          typeof p.hash !== 'string' ||
          typeof p.salt !== 'string' ||
          typeof p.active !== 'boolean' ||
          !['admin', 'user'].includes(p.role),
      )
    )
      throw new Error();
    if (
      state.resources.some(
        (r) =>
          ![
            'computers',
            'headphones',
            'chargers',
            'rooms',
            'classrooms',
            'events',
            'parking',
          ].includes(r.category) ||
          typeof r.name !== 'string' ||
          typeof r.code !== 'string' ||
          typeof r.location !== 'string' ||
          !['available', 'maintenance'].includes(r.status) ||
          !Number.isInteger(r.capacity) ||
          r.capacity < 0,
      )
    )
      throw new Error();
    if (
      state.requests.some(
        (r) =>
          !users.has(r.user_id) ||
          !resources.has(r.resource_id) ||
          ![
            'pending',
            'approved',
            'proposed',
            'rejected',
            'cancelled',
            'checked_out',
            'completed',
          ].includes(r.status) ||
          typeof r.start !== 'string' ||
          typeof r.end !== 'string' ||
          (r.status === 'proposed' &&
            (!r.proposal ||
              typeof r.proposal.start !== 'string' ||
              typeof r.proposal.end !== 'string')),
      )
    )
      throw new Error();
    if (
      state.history.some(
        (h) =>
          !users.has(h.user_id) || !users.has(h.actor_id) || !Number.isFinite(Date.parse(h.at)),
      )
    )
      throw new Error();
    return state;
  } catch {
    throw new Error(
      'Los datos locales están dañados o no son compatibles. Se conservaron sin cambios; contacte al responsable del proyecto.',
    );
  }
}
export function readStored(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    throw new Error(
      'No se puede leer el almacenamiento local. Habilite los datos del sitio en este navegador.',
    );
  }
}
export function writeStored(storage, key, state) {
  try {
    storage.setItem(key, JSON.stringify(state));
  } catch {
    throw new Error(
      'No se pudo guardar: el almacenamiento está lleno o bloqueado. La operación no se registró.',
    );
  }
}
