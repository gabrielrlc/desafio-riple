import { ERRO_HORARIO, calcularQuadro, hojeEmSaoPaulo, paraMinutos } from './calculo';

describe('quadro de horas do apontamento', () => {
  it('converte HH:MM em minutos e recusa o que não é horário', () => {
    expect(paraMinutos('08:30')).toBe(510);
    expect(paraMinutos('')).toBeNull();
    expect(paraMinutos('24:00')).toBeNull();
    expect(paraMinutos('8:00')).toBeNull();
  });

  it('AP-08: 8h às 17h desconta 1h de almoço', () => {
    expect(calcularQuadro('08:00', '17:00')).toEqual({
      almoco: 60,
      trabalhados: 480,
      regulares: 480,
      banco: 0,
      extra: 0,
    });
  });

  it('AP-08: exatamente 6h não desconta; 6h01 desconta', () => {
    expect(calcularQuadro('08:00', '14:00')).toMatchObject({ almoco: 0, trabalhados: 360 });
    expect(calcularQuadro('08:00', '14:01')).toMatchObject({ almoco: 60, trabalhados: 301 });
  });

  it('AP-09: divide em regulares, banco e extra', () => {
    expect(calcularQuadro('07:00', '20:00')).toEqual({
      almoco: 60,
      trabalhados: 720,
      regulares: 480,
      banco: 120,
      extra: 120,
    });
    expect(calcularQuadro('08:00', '19:00')).toMatchObject({ banco: 120, extra: 0 });
    expect(calcularQuadro('08:00', '18:00')).toMatchObject({ regulares: 480, banco: 60 });
  });

  it('saída igual, antes da entrada ou vazia dá erro', () => {
    expect(calcularQuadro('08:00', '08:00')).toEqual({ erro: ERRO_HORARIO });
    expect(calcularQuadro('10:00', '09:00')).toEqual({ erro: ERRO_HORARIO });
    expect(calcularQuadro('08:00', '')).toEqual({ erro: ERRO_HORARIO });
    expect(ERRO_HORARIO).toBe('A saída precisa ser depois da entrada.');
  });

  it('hoje segue o fuso de Brasília', () => {
    // 02:30 UTC do dia 22 ainda é 23:30 do dia 21 em Brasília.
    expect(hojeEmSaoPaulo(new Date('2026-12-22T02:30:00Z'))).toBe('2026-12-21');
    expect(hojeEmSaoPaulo(new Date('2026-12-22T03:30:00Z'))).toBe('2026-12-22');
  });
});
