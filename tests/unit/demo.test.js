import { createDemo } from '../../src/data/demo.js';
import { escape } from '../../src/lib/ui.js';
const future = (hour) => new Date(Date.now() + hour * 3600000).toISOString();
test('el usuario solo recibe sus datos y no puede administrar', async () => {
  const api = createDemo();
  await api.signIn('user');
  const data = await api.load();
  expect(data.reservations.every((r) => r.user_id === 'demo-user')).toBe(true);
  expect(data.profiles).toHaveLength(1);
  await expect(api.setRole('demo-user', 'admin')).rejects.toThrow();
  await expect(api.cancelReservation('res3')).rejects.toThrow();
});
test('reserva, conflicto, edición y cancelación conservan historial', async () => {
  const api = createDemo();
  await api.signIn('user');
  const values = {
    equipment_id: 'eq4',
    starts_at: future(5),
    ends_at: future(6),
    purpose: 'Clase',
  };
  await api.saveReservation(values);
  await expect(api.saveReservation(values)).rejects.toThrow('no está disponible');
  const reservation = (await api.load()).reservations.find((r) => r.equipment_id === 'eq4');
  await api.saveReservation({ ...values, id: reservation.id, ends_at: future(7) });
  await api.cancelReservation(reservation.id);
  const data = await api.load();
  expect(data.reservations.find((r) => r.id === reservation.id).status).toBe('cancelled');
  expect(data.history.some((h) => h.action === 'Reserva cancelada')).toBe(true);
});
test('entrega, devolución con daños y devolución repetida', async () => {
  const api = createDemo();
  await api.signIn('admin');
  await api.deliverLoan('res3', 'Gabriel');
  await expect(api.deliverLoan('res3', 'Gabriel')).rejects.toThrow();
  const loan = (await api.load()).loans.find((l) => l.reservation_id === 'res3');
  await api.returnLoan(loan.id, 'damaged', 'Lente dañado');
  await expect(api.returnLoan(loan.id, 'good', '')).rejects.toThrow();
  expect((await api.load()).equipment.find((e) => e.id === 'eq3').status).toBe('maintenance');
});
test('escapa contenido de usuarios al representar HTML', () =>
  expect(escape('<img src=x onerror="alert(1)">')).toBe(
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;',
  ));
