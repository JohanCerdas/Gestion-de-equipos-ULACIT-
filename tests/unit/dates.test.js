import { localInput, toISO, validatePeriod, overlaps, formatDate } from '../../src/lib/dates.js';
describe('Periodos y horario de Costa Rica', () => {
  test('convierte independientemente de la zona del navegador', () => {
    expect(toISO('2030-01-02T08:30')).toBe('2030-01-02T14:30:00.000Z');
    expect(localInput('2030-01-02T14:30:00Z')).toBe('2030-01-02T08:30');
    expect(formatDate('2030-01-02T14:30:00Z')).toContain('8:30');
  });
  test.each(['2030-02-30T08:00', '2030-01-01T25:00', 'invalid', ''])(
    'rechaza fecha inválida %s',
    (value) => expect(() => toISO(value)).toThrow(),
  );
  test('rechaza pasado, periodo vacío e invertido', () => {
    expect(() => validatePeriod('2000-01-01', '2000-01-02')).toThrow();
    expect(() => validatePeriod('2030-01-01', '2030-01-01')).toThrow();
    expect(() => validatePeriod('2030-01-02', '2030-01-01')).toThrow();
  });
  test('permite periodos consecutivos y detecta contención', () => {
    expect(
      overlaps('2030-01-01T08:00Z', '2030-01-01T09:00Z', '2030-01-01T09:00Z', '2030-01-01T10:00Z'),
    ).toBe(false);
    expect(
      overlaps('2030-01-01T08:00Z', '2030-01-01T12:00Z', '2030-01-01T09:00Z', '2030-01-01T10:00Z'),
    ).toBe(true);
  });
});
