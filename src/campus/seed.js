import { addDays, today } from './rules.js';
export const INITIAL_ACCOUNTS = [
  { id: 'local-admin', name: 'Administración de recursos', email: 'administrador@equipos.example', carnet: 'UL-ADM-0001', role: 'admin', active: true, password: 'Admin2026!' },
  { id: 'local-user', name: 'Fabricio Sánchez', email: 'usuario@equipos.example', carnet: 'UL-2026-0001', role: 'user', active: true, password: 'Usuario2026!' }
];
export const initialResources = [
  ['laptop-01', 'EQ-001', 'Laptop Dell Latitude', 'computers', 'Biblioteca · Préstamo de equipos', 'Intel Core i5 · 16 GB RAM · Cargador y estuche incluidos', 0],
  ['laptop-02', 'EQ-002', 'Laptop Lenovo ThinkPad', 'computers', 'Laboratorio de tecnología', 'Intel Core i7 · 16 GB RAM · Ideal para proyectos de clase', 0],
  ['headphones-01', 'EQ-003', 'Audífonos Sony', 'headphones', 'Biblioteca · Préstamo de equipos', 'Cancelación de ruido · Conexión por cable · Estuche incluido', 0],
  ['headphones-02', 'EQ-004', 'Audífonos Logitech', 'headphones', 'Laboratorio de medios', 'Micrófono integrado · Conexión USB · Para reuniones y clases', 0],
  ['charger-01', 'EQ-005', 'Cargador USB-C 65 W', 'chargers', 'Biblioteca · Préstamo de equipos', 'Compatible con computadoras y tabletas USB-C', 0],
  ['charger-02', 'EQ-006', 'Cargador Dell 90 W', 'chargers', 'Soporte de tecnología', 'En revisión técnica · Adaptador para laptop Dell', 0],
  ['room-01', 'SA-001', 'Sala de estudio colaborativo', 'rooms', 'Biblioteca · Piso 2', 'Mesa de trabajo · Pizarra · Pantalla para presentaciones', 8],
  ['room-02', 'SA-002', 'Sala de reuniones', 'rooms', 'Edificio principal · Piso 3', 'Pantalla de videoconferencia · Mesa de reuniones', 12],
  ['class-01', 'AU-301', 'Aula 301', 'classrooms', 'Edificio principal · Piso 3', 'Proyector · Pizarra · Mobiliario para trabajo académico', 30],
  ['class-02', 'AU-402', 'Aula 402', 'classrooms', 'Edificio principal · Piso 4', 'Pantalla · Computadora del docente · Acceso a internet', 40],
  ['event-01', 'EV-001', 'Auditorio para eventos', 'events', 'Campus principal · Planta baja', 'Charlas, talleres y actividades académicas · Requiere aprobación', 100],
  ['parking-01', 'PE-001', 'Parqueo de emergencia A', 'parking', 'Acceso principal · Espacio A', 'Uso excepcional sujeto a aprobación · Indique placa y motivo', 0],
  ['parking-02', 'PE-002', 'Parqueo de emergencia B', 'parking', 'Acceso principal · Espacio B', 'Uso excepcional sujeto a aprobación · Indique placa y motivo', 0]
].map(([id, code, name, category, location, description, capacity]) => ({ id, code, name, category, location, description, capacity, status: id === 'charger-02' ? 'maintenance' : 'available' }));
export function seed(profiles) {
  const make = (id, resource_id, start, end, status, purpose, extra = {}) => ({ id, code: `SOL-${id.slice(-3)}`, user_id: 'local-user', resource_id, start, end, status, purpose, type: ['room-01', 'event-01'].includes(resource_id) ? 'reservation' : 'loan', title: '', attendees: resource_id === 'room-01' ? 4 : null, plate: '', note: '', proposal: null, created_at: new Date().toISOString(), ...extra });
  const requests = [
    make('request-001', 'laptop-01', addDays(2), addDays(3), 'approved', 'Preparación de proyecto de investigación'),
    make('request-002', 'headphones-01', today(), addDays(1), 'checked_out', 'Clases virtuales', { delivered_at: today(), responsible: 'Fabricio Sánchez' }),
    make('request-003', 'room-01', addDays(5), addDays(5), 'pending', 'Reunión del equipo de proyecto'),
    make('request-004', 'charger-01', addDays(-4), addDays(-3), 'completed', 'Trabajo de clase', { returned_at: addDays(-3), condition: 'good' })
  ];
  return { version: 1, profiles, resources: structuredClone(initialResources), requests, history: requests.map((r, i) => ({ id: `history-${i}`, request_id: r.id, resource_id: r.resource_id, user_id: r.user_id, actor_id: 'local-admin', action: r.status === 'checked_out' ? 'Préstamo entregado' : r.status === 'completed' ? 'Devolución registrada' : r.status === 'pending' ? 'Solicitud enviada' : 'Solicitud aprobada', details: r.purpose, at: new Date().toISOString() })) };
}
