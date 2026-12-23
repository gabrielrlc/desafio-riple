import { verificarApontamento } from '../../apontamento/regras/apontamento.js';
import {
  horasAFaturar,
  motivoParaNaoAjustar,
  motivoParaNaoDesfazer,
  motivoParaNaoDesfazerRecusa,
  motivoParaNaoRecusar,
  motivoParaNaoValidar,
} from './validacao.js';

const h = (horas: number, minutos = 0) => horas * 60 + minutos;

describe('APR-01 e D24 validar', () => {
  it('APR-01: só o apontamento aguardando validação pode ser validado', () => {
    expect(motivoParaNaoValidar('ENVIADO', 'ABERTO')).toBeNull();
    expect(motivoParaNaoValidar('VALIDADO', 'ABERTO')).toBe(
      'Este apontamento já foi validado ou recusado.',
    );
    expect(motivoParaNaoValidar('REJEITADO', 'ABERTO')).toBe(
      'Este apontamento já foi validado ou recusado.',
    );
  });

  it('APR-04: data em período fechado não é validada', () => {
    expect(motivoParaNaoValidar('ENVIADO', 'FECHADO')).toBe(
      'Esta data pertence a um período já fechado.',
    );
  });

  it('D24: a extra é multiplicada pelo percentual do contrato na validação', () => {
    expect(horasAFaturar(h(8), h(2), h(1), 150)).toEqual({
      percentualExtra: 150,
      minutosFaturaveis: h(11, 30),
    });
  });

  it('D24 e AP-12: sem extra, o total é regulares mais banco', () => {
    expect(horasAFaturar(h(6), 0, 0, 175).minutosFaturaveis).toBe(h(6));
  });
});

describe('APR-03 recusar', () => {
  it('APR-03: motivo com menos de 10 caracteres é recusado', () => {
    expect(motivoParaNaoRecusar('ENVIADO', ' Curto 12 ')).toBe(
      'Descreva o motivo com pelo menos 10 caracteres.',
    );
    expect(motivoParaNaoRecusar('ENVIADO', 'Horário errado')).toBeNull();
  });

  it('APR-03 e D40: só o aguardando validação pode ser recusado', () => {
    expect(motivoParaNaoRecusar('VALIDADO', 'Horário errado')).toBe(
      'Só é possível recusar apontamento aguardando validação.',
    );
    expect(motivoParaNaoRecusar('REJEITADO', 'Horário errado')).toBe(
      'Só é possível recusar apontamento aguardando validação.',
    );
  });
});

describe('APR-04 desfazer', () => {
  it('APR-04: validado de período aberto pode ser desfeito', () => {
    expect(motivoParaNaoDesfazer('VALIDADO', 'ABERTO')).toBeNull();
  });

  it('APR-04: período fechado não desfaz', () => {
    expect(motivoParaNaoDesfazer('VALIDADO', 'FECHADO')).toBe(
      'Esta data pertence a um período já fechado.',
    );
  });

  it('APR-04: só o validado pode ser desfeito', () => {
    expect(motivoParaNaoDesfazer('ENVIADO', 'ABERTO')).toBe(
      'Só é possível desfazer um apontamento validado.',
    );
  });
});

describe('P9 desfazer a recusa', () => {
  it('P9: recusado de período aberto pode voltar a aguardar', () => {
    expect(motivoParaNaoDesfazerRecusa('REJEITADO', 'ABERTO')).toBeNull();
  });

  it('P9: período fechado não desfaz a recusa', () => {
    expect(motivoParaNaoDesfazerRecusa('REJEITADO', 'FECHADO')).toBe(
      'Esta data pertence a um período já fechado.',
    );
  });

  it('P9: só o recusado tem a recusa desfeita', () => {
    for (const status of ['ENVIADO', 'VALIDADO'] as const) {
      expect(motivoParaNaoDesfazerRecusa(status, 'ABERTO')).toBe(
        'Só é possível desfazer a recusa de um apontamento recusado.',
      );
    }
  });
});

describe('P5 editar', () => {
  it('P5: pendente e validado podem ser ajustados com justificativa', () => {
    const just = 'Saiu às 16h, segundo o profissional';
    expect(motivoParaNaoAjustar('ENVIADO', 'ABERTO', just)).toBeNull();
    expect(motivoParaNaoAjustar('VALIDADO', 'ABERTO', just)).toBeNull();
  });

  it('P5: justificativa com menos de 10 caracteres é recusada', () => {
    expect(motivoParaNaoAjustar('ENVIADO', 'ABERTO', 'curta')).toBe(
      'Escreva a justificativa do ajuste com pelo menos 10 caracteres.',
    );
  });

  it('P5 e D40: recusado não é ajustado', () => {
    expect(motivoParaNaoAjustar('REJEITADO', 'ABERTO', 'Ajuste qualquer')).toBe(
      'Só é possível ajustar apontamento aguardando validação ou validado.',
    );
  });

  it('P5: apontamento em período fechado não é ajustado', () => {
    expect(motivoParaNaoAjustar('VALIDADO', 'FECHADO', 'Ajuste qualquer')).toBe(
      'Esta data pertence a um período já fechado.',
    );
  });

  it('P5: no ajuste pela gestão, a sobreposição fala do mesmo profissional', () => {
    const erro = verificarApontamento({
      hoje: '2026-12-22',
      data: '2026-12-10',
      entradaMinuto: h(8),
      saidaMinuto: h(12),
      descricao: 'Revisão das regras de saldo',
      os: { status: 'ATIVA', inicio: '2026-11-01', fim: '2026-12-31' },
      periodo: 'ABERTO',
      outrosDoDia: [
        { entradaMinuto: h(11), saidaMinuto: h(13), minutosTrabalhados: h(2) },
      ],
      saldoMinutos: h(40),
      percentualExtra: 150,
      porGestao: true,
    });
    expect(erro).toBe(
      'Este horário coincide com outro apontamento do mesmo profissional no mesmo dia.',
    );
  });
});

describe('#29 limite de tamanho', () => {
  it('#29: motivo da recusa acima de 1.000 caracteres é recusado', () => {
    expect(motivoParaNaoRecusar('ENVIADO', 'm'.repeat(1000))).toBeNull();
    expect(motivoParaNaoRecusar('ENVIADO', 'm'.repeat(1001))).toBe(
      'O motivo pode ter no máximo 1.000 caracteres.',
    );
  });

  it('#29: justificativa do ajuste acima de 1.000 caracteres é recusada', () => {
    expect(motivoParaNaoAjustar('ENVIADO', 'ABERTO', 'j'.repeat(1001))).toBe(
      'A justificativa pode ter no máximo 1.000 caracteres.',
    );
  });
});
