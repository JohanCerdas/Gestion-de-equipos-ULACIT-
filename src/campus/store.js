import { seed, INITIAL_ACCOUNTS } from './seed.js';
import {
  ACTIVE,
  today,
  validateDates,
  available,
  activeCount,
  requiredText,
  validateDetails,
  validateRequestForResource,
} from './rules.js';
import { parseState, readStored, writeStored } from './storage.js';
export const STORAGE_KEY = 'ulacit-campus-v1';
const SESSION_KEY = 'ulacit-campus-session-v1';
const EXPIRY_KEY = 'ulacit-campus-session-expires';
const uuid = () => crypto.randomUUID();
const cleanProfile = ({ hash: _hash, salt: _salt, ...profile }) => profile;
async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (n) => n.toString(16).padStart(2, '0')).join('');
}
export function createCampusStore(storage = localStorage, session = sessionStorage) {
  let profileId = session.getItem(SESSION_KEY);
  const locked = (action) =>
    typeof window !== 'undefined' && globalThis.navigator?.locks
      ? navigator.locks.request(STORAGE_KEY, async () => action())
      : action();
  function read() {
    const raw = readStored(storage, STORAGE_KEY);
    if (!raw) throw new Error('No se encontraron los datos locales. Recargue la página.');
    return parseState(raw);
  }
  const identity = (state) => {
    if (Date.now() >= Number(session.getItem(EXPIRY_KEY) || 0)) {
      profileId = null;
      throw new Error('La sesión terminó. Inicie sesión nuevamente.');
    }
    const p = state.profiles.find((p) => p.id === profileId && p.active);
    if (!p) throw new Error('Su carnet está inactivo o la sesión terminó.');
    return p;
  };
  const requireAdmin = (state) => {
    const p = identity(state);
    if (p.role !== 'admin') throw new Error('Esta acción corresponde al administrador.');
    return p;
  };
  const getRequest = (state, id, p) => {
    const row = state.requests.find((r) => r.id === id);
    if (!row || (p.role !== 'admin' && row.user_id !== p.id))
      throw new Error('Solicitud no encontrada o sin permiso.');
    return row;
  };
  const getResource = (state, id) => {
    const row = state.resources.find((r) => r.id === id);
    if (!row) throw new Error('Recurso no encontrado.');
    return row;
  };
  const activeApplicant = (state, row) => {
    if (!state.profiles.some((p) => p.id === row.user_id && p.active))
      throw new Error('El carnet del solicitante está deshabilitado.');
  };
  const log = (state, row, actor, action, details = '') =>
    state.history.unshift({
      id: uuid(),
      request_id: row.id,
      resource_id: row.resource_id,
      user_id: row.user_id,
      actor_id: actor.id,
      action,
      details,
      at: new Date().toISOString(),
    });
  const mutate = (transform) =>
    locked(() => {
      const state = read();
      const result = transform(state);
      writeStored(storage, STORAGE_KEY, state);
      return result;
    });
  return {
    async init() {
      await locked(async () => {
        if (readStored(storage, STORAGE_KEY)) {
          read();
          return;
        }
        const profiles = await Promise.all(
          INITIAL_ACCOUNTS.map(async ({ password, ...p }) => {
            const salt = uuid();
            return { ...p, salt, hash: await hashPassword(password, salt) };
          }),
        );
        writeStored(storage, STORAGE_KEY, seed(profiles));
      });
    },
    async signIn(carnet, password) {
      const p = read().profiles.find(
        (p) =>
          p.carnet === String(carnet).trim().toUpperCase() ||
          p.email.toLowerCase() === String(carnet).trim().toLowerCase(),
      );
      if (!p || !p.active || (await hashPassword(password, p.salt)) !== p.hash)
        throw new Error('Carnet o contraseña incorrectos, o cuenta inactiva.');
      try {
        session.setItem(EXPIRY_KEY, String(Date.now() + 4 * 60 * 60 * 1000));
        session.setItem(SESSION_KEY, p.id);
      } catch {
        throw new Error('No se puede guardar la sesión. Habilite los datos del sitio.');
      }
      profileId = p.id;
      return cleanProfile(p);
    },
    signOut() {
      profileId = null;
      session.removeItem(SESSION_KEY);
      session.removeItem(EXPIRY_KEY);
    },
    session() {
      if (!profileId) return null;
      if (Date.now() >= Number(session.getItem(EXPIRY_KEY) || 0)) {
        this.signOut();
        return null;
      }
      const state = read();
      if (!state.profiles.some((p) => p.id === profileId && p.active)) {
        this.signOut();
        return null;
      }
      return cleanProfile(identity(state));
    },
    load() {
      const state = read(),
        p = identity(state);
      return {
        profile: cleanProfile(p),
        resources: state.resources,
        profiles: state.profiles
          .filter((row) => p.role === 'admin' || row.id === p.id)
          .map(cleanProfile),
        requests: state.requests.filter((r) => p.role === 'admin' || r.user_id === p.id),
        history: state.history.filter((r) => p.role === 'admin' || r.user_id === p.id),
      };
    },
    availability(resourceId, start, end, exclude) {
      validateDates(start, end);
      const state = read();
      identity(state);
      return available(state, resourceId, { start, end }, exclude);
    },
    async saveRequest(input) {
      return mutate((state) => {
        const p = identity(state);
        if (p.role !== 'user')
          throw new Error('Ingrese con un carnet de usuario para enviar solicitudes.');
        validateDates(input.start, input.end);
        const resource = getResource(state, input.resource_id);
        if (resource.status !== 'available') throw new Error('Este recurso está en mantenimiento.');
        let row = input.id && getRequest(state, input.id, p);
        if (row && !['pending', 'proposed', 'approved'].includes(row.status))
          throw new Error(
            'Solo puede modificar solicitudes pendientes, aprobadas o con fecha alternativa.',
          );
        if (!row && activeCount(state, p.id) >= 5)
          throw new Error(
            'Ya tiene 5 solicitudes activas. Cancele o finalice una antes de crear otra.',
          );
        const details = validateDetails(resource, input);
        if (!available(state, resource.id, input, row?.id))
          throw new Error('El recurso no está disponible para esas fechas. Elija otro periodo.');
        if (!row) {
          row = {
            id: uuid(),
            code: `SOL-${String(state.requests.length + 1).padStart(4, '0')}`,
            user_id: p.id,
            created_at: new Date().toISOString(),
          };
          state.requests.push(row);
        }
        Object.assign(row, details, {
          resource_id: resource.id,
          start: input.start,
          end: input.end,
          type: ['computers', 'headphones', 'chargers'].includes(resource.category)
            ? input.type === 'reservation'
              ? 'reservation'
              : 'loan'
            : 'reservation',
          status: 'pending',
          proposal: null,
          note: '',
        });
        log(state, row, p, input.id ? 'Solicitud modificada' : 'Solicitud enviada', row.purpose);
        return row.id;
      });
    },
    async cancel(id) {
      return mutate((state) => {
        const p = identity(state),
          row = getRequest(state, id, p);
        if (!['pending', 'proposed', 'approved'].includes(row.status))
          throw new Error('Esta solicitud ya no se puede cancelar.');
        row.status = 'cancelled';
        row.proposal = null;
        log(state, row, p, 'Solicitud cancelada');
      });
    },
    async review(id, decision, input = {}) {
      return mutate((state) => {
        const p = requireAdmin(state),
          row = getRequest(state, id, p);
        if (!['pending', 'proposed', 'approved'].includes(row.status))
          throw new Error('La solicitud ya no admite revisión.');
        if (decision === 'reject') {
          row.note = requiredText(input.note, 'Motivo de la denegación');
          row.status = 'rejected';
          row.proposal = null;
          log(state, row, p, 'Solicitud denegada', row.note);
          return;
        }
        if (decision === 'approve') {
          if (row.status === 'approved') throw new Error('Esta solicitud ya está aprobada.');
          activeApplicant(state, row);
          validateRequestForResource(getResource(state, row.resource_id), row);
          validateDates(row.start, row.end);
          if (row.status === 'proposed')
            throw new Error('La fecha alternativa debe ser aceptada por el usuario.');
          if (!available(state, row.resource_id, row, row.id))
            throw new Error('Ya no hay disponibilidad para esas fechas. Proponga otro periodo.');
          row.status = 'approved';
          row.note = String(input.note || '')
            .trim()
            .slice(0, 500);
          row.proposal = null;
          log(state, row, p, 'Solicitud aprobada', row.note);
          return;
        }
        if (decision === 'propose') {
          activeApplicant(state, row);
          validateRequestForResource(getResource(state, row.resource_id), row);
          validateDates(input.start, input.end);
          if (!available(state, row.resource_id, input, row.id))
            throw new Error('El recurso tampoco está disponible para la fecha alternativa.');
          row.proposal = {
            start: input.start,
            end: input.end,
            note: requiredText(input.note, 'Mensaje para el usuario'),
          };
          row.status = 'proposed';
          row.note = row.proposal.note;
          log(
            state,
            row,
            p,
            'Fecha alternativa propuesta',
            `${input.start} / ${input.end}: ${row.note}`,
          );
          return;
        }
        throw new Error('Acción no válida.');
      });
    },
    async answerProposal(id, accept) {
      return mutate((state) => {
        const p = identity(state),
          row = getRequest(state, id, p);
        if (p.id !== row.user_id || row.status !== 'proposed' || !row.proposal)
          throw new Error('No hay una propuesta pendiente para su cuenta.');
        if (accept) {
          validateRequestForResource(getResource(state, row.resource_id), row);
          validateDates(row.proposal.start, row.proposal.end);
          if (!available(state, row.resource_id, row.proposal, row.id))
            throw new Error('La fecha propuesta ya no está disponible. Contacte al administrador.');
          row.start = row.proposal.start;
          row.end = row.proposal.end;
          row.status = 'approved';
        } else row.status = 'pending';
        row.proposal = null;
        log(state, row, p, accept ? 'Fecha alternativa aceptada' : 'Fecha alternativa no aceptada');
      });
    },
    async deliver(id, responsible) {
      return mutate((state) => {
        const p = requireAdmin(state),
          row = getRequest(state, id, p),
          resource = getResource(state, row.resource_id);
        if (row.status !== 'approved' || row.type !== 'loan')
          throw new Error('Solo se entregan préstamos aprobados.');
        activeApplicant(state, row);
        validateRequestForResource(resource, row);
        if (resource.status !== 'available' || !available(state, resource.id, row, row.id))
          throw new Error('El equipo no está disponible para entregar.');
        if (today() < row.start || today() > row.end)
          throw new Error('La entrega debe realizarse dentro de las fechas aprobadas.');
        row.responsible = requiredText(responsible, 'Responsable', 120);
        row.delivered_at = today();
        row.status = 'checked_out';
        log(state, row, p, 'Préstamo entregado', row.responsible);
      });
    },
    async finish(id, condition = 'good', observations = '') {
      return mutate((state) => {
        const p = requireAdmin(state),
          row = getRequest(state, id, p);
        if (
          row.status !== 'checked_out' &&
          !(row.status === 'approved' && row.type === 'reservation' && row.end < today())
        )
          throw new Error('El préstamo debe estar entregado o la reserva debe haber finalizado.');
        if (!['good', 'damaged'].includes(condition))
          throw new Error('Seleccione una condición válida.');
        const loan = row.status === 'checked_out';
        const notes =
          loan && condition === 'damaged'
            ? requiredText(observations, 'Descripción del daño', 1000)
            : String(observations).trim().slice(0, 1000);
        row.status = 'completed';
        row.returned_at = today();
        row.condition = condition;
        row.observations = notes;
        if (loan && condition === 'damaged')
          getResource(state, row.resource_id).status = 'maintenance';
        log(
          state,
          row,
          p,
          loan ? 'Devolución registrada' : 'Reserva finalizada',
          row.observations || 'Sin observaciones',
        );
      });
    },
    async saveResource(input) {
      return mutate((state) => {
        const p = requireAdmin(state);
        let resource = input.id && getResource(state, input.id);
        const code = requiredText(input.code, 'Código', 40).toUpperCase();
        if (state.resources.some((r) => r.id !== resource?.id && r.code === code))
          throw new Error('Ya existe un recurso con ese código.');
        if (
          ![
            'computers',
            'headphones',
            'chargers',
            'rooms',
            'classrooms',
            'events',
            'parking',
          ].includes(input.category)
        )
          throw new Error('Categoría inválida.');
        if (!['available', 'maintenance'].includes(input.status))
          throw new Error('Estado inválido.');
        if (
          input.status === 'maintenance' &&
          state.requests.some((r) => r.resource_id === resource?.id && r.status === 'checked_out')
        )
          throw new Error('Registre primero la devolución.');
        const capacity = ['rooms', 'classrooms', 'events'].includes(input.category)
          ? Number(input.capacity)
          : 0;
        if (
          !Number.isInteger(capacity) ||
          capacity < 0 ||
          capacity > 1000 ||
          (['rooms', 'classrooms', 'events'].includes(input.category) && capacity < 1)
        )
          throw new Error('Indique una capacidad entre 1 y 1000.');
        if (
          resource &&
          resource.category !== input.category &&
          state.requests.some((r) => r.resource_id === resource.id && ACTIVE.includes(r.status))
        )
          throw new Error('No puede cambiar la categoría de un recurso con solicitudes activas.');
        if (
          capacity &&
          state.requests.some(
            (r) =>
              r.resource_id === resource?.id && ACTIVE.includes(r.status) && r.attendees > capacity,
          )
        )
          throw new Error('La capacidad no puede ser menor que el aforo de una solicitud activa.');
        if (!resource) {
          resource = { id: uuid() };
          state.resources.push(resource);
        }
        Object.assign(resource, {
          code,
          name: requiredText(input.name, 'Nombre', 120),
          category: input.category,
          location: requiredText(input.location, 'Ubicación', 120),
          description: String(input.description || '')
            .trim()
            .slice(0, 1000),
          status: input.status,
          capacity,
        });
        state.history.unshift({
          id: uuid(),
          user_id: p.id,
          actor_id: p.id,
          resource_id: resource.id,
          action: 'Recurso actualizado',
          details: resource.name,
          at: new Date().toISOString(),
        });
      });
    },
    async createUser(input) {
      const password = requiredText(input.password, 'Contraseña', 128);
      if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
      const salt = uuid(),
        hash = await hashPassword(password, salt);
      return mutate((state) => {
        const actor = requireAdmin(state);
        const email = requiredText(input.email, 'Correo', 254).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Ingrese un correo válido.');
        if (state.profiles.some((p) => p.email.toLowerCase() === email))
          throw new Error('Ya existe una cuenta con ese correo.');
        const year = today().slice(0, 4);
        let sequence = 1,
          carnet;
        do {
          carnet = `UL-${year}-${String(sequence++).padStart(4, '0')}`;
        } while (state.profiles.some((p) => p.carnet === carnet));
        const user = {
          id: uuid(),
          carnet,
          name: requiredText(input.name, 'Nombre', 120),
          email,
          role: 'user',
          active: true,
          salt,
          hash,
        };
        state.profiles.push(user);
        state.history.unshift({
          id: uuid(),
          user_id: user.id,
          actor_id: actor.id,
          action: 'Usuario creado',
          details: user.carnet,
          at: new Date().toISOString(),
        });
        return cleanProfile(user);
      });
    },
    async setUserActive(id, active) {
      return mutate((state) => {
        const p = requireAdmin(state),
          target = state.profiles.find((u) => u.id === id);
        if (!target || target.id === p.id || target.role === 'admin')
          throw new Error('Solo puede cambiar la vigencia de carnets de usuario.');
        target.active = Boolean(active);
        state.history.unshift({
          id: uuid(),
          user_id: target.id,
          actor_id: p.id,
          action: active ? 'Carnet habilitado' : 'Carnet deshabilitado',
          details: target.carnet,
          at: new Date().toISOString(),
        });
      });
    },
  };
}
