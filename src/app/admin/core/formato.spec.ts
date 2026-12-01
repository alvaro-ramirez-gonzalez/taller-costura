import { describe, expect, it } from 'vitest';
import { formatearHorario } from './formato';

describe('formatearHorario', () => {
  it('convierte horas de 24 h al formato de 12 h', () => {
    expect(formatearHorario('Lunes a sábado, 9:00 a 13:00')).toBe(
      'Lunes a sábado, 9:00 a. m. a 1:00 p. m.',
    );
  });

  it('no duplica el sufijo cuando ya viene en formato de 12 h', () => {
    expect(formatearHorario('Lunes a sábado, de 9:00 a. m. a 6:00 p. m.')).toBe(
      'Lunes a sábado, de 9:00 a. m. a 6:00 p. m.',
    );
  });

  it('convierte medianoche y mediodía', () => {
    expect(formatearHorario('0:00 a 12:00')).toBe('12:00 a. m. a 12:00 p. m.');
  });
});
