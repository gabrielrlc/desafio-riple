import {
  formatarMinutos,
  verificarApontamento,
  type ContextoApontamento,
} from './apontamento.js';

const h = (horas: number, minutos = 0) => horas * 60 + minutos;

function contexto(
  extra: Partial<ContextoApontamento> = {},
): ContextoApontamento {
  return {
    hoje: '2026-12-22',
    data: '2026-12-10',
    entradaMinuto: h(8),
    saidaMinuto: h(17),
    descricao: 'Revisão das regras de saldo',
    os: { status: 'ATIVA', inicio: '2026-11-01', fim: '2026-12-31' },
    periodo: 'ABERTO',
    outrosDoDia: [],
    saldoMinutos: h(40),
    percentualExtra: 150,
    ...extra,
  };
}

describe('verificarApontamento', () => {
  it('AP-01: apontamento completo e dentro das regras passa', () => {
    expect(verificarApontamento(contexto())).toBeNull();
  });

  it('AP-08: saída antes da entrada é recusada', () => {
    expect(
      verificarApontamento(
        contexto({ entradaMinuto: h(17), saidaMinuto: h(8) }),
      ),
    ).toBe('A saída precisa ser depois da entrada.');
  });

  it('AP-03: data futura é recusada; hoje é aceito', () => {
    expect(verificarApontamento(contexto({ data: '2026-12-23' }))).toBe(
      'Não é possível registrar horas em data futura.',
    );
    expect(verificarApontamento(contexto({ data: '2026-12-22' }))).toBeNull();
  });

  it('AP-01: descrição com menos de 10 caracteres, sem os espaços das pontas, é recusada', () => {
    expect(verificarApontamento(contexto({ descricao: '   curta   ' }))).toBe(
      'Descreva as atividades com pelo menos 10 caracteres.',
    );
    expect(
      verificarApontamento(contexto({ descricao: '1234567890' })),
    ).toBeNull();
  });

  it('AP-04: OS suspensa ou encerrada é recusada', () => {
    for (const status of ['SUSPENSA', 'ENCERRADA'] as const) {
      expect(
        verificarApontamento(
          contexto({
            os: { status, inicio: '2026-11-01', fim: '2026-12-31' },
          }),
        ),
      ).toBe('Esta ordem de serviço não está ativa.');
    }
  });

  it('AP-04: data fora da vigência da OS é recusada', () => {
    expect(verificarApontamento(contexto({ data: '2026-10-31' }))).toBe(
      'A data está fora da vigência da ordem de serviço.',
    );
  });

  it('AP-05: data sem ciclo de período é recusada', () => {
    expect(verificarApontamento(contexto({ periodo: 'SEM_PERIODO' }))).toBe(
      'Não há período de faturamento para esta data.',
    );
  });

  it('AP-05: período fechado é recusado', () => {
    expect(verificarApontamento(contexto({ periodo: 'FECHADO' }))).toBe(
      'Esta data pertence a um período já fechado.',
    );
  });

  it('D9: horário que cruza outro do mesmo dia é recusado', () => {
    const outro = {
      entradaMinuto: h(13),
      saidaMinuto: h(18),
      minutosTrabalhados: h(5),
    };
    expect(verificarApontamento(contexto({ outrosDoDia: [outro] }))).toBe(
      'Este horário coincide com outro apontamento seu no mesmo dia.',
    );
  });

  it('D9: encostar no outro apontamento é permitido', () => {
    const outro = {
      entradaMinuto: h(13),
      saidaMinuto: h(16),
      minutosTrabalhados: h(3),
    };
    expect(
      verificarApontamento(
        contexto({
          entradaMinuto: h(8),
          saidaMinuto: h(13),
          outrosDoDia: [outro],
        }),
      ),
    ).toBeNull();
  });

  it('D9: mais de 12h trabalhadas no dia é recusado; exatamente 12h passa', () => {
    const manha = {
      entradaMinuto: h(0),
      saidaMinuto: h(5),
      minutosTrabalhados: h(5),
    };
    // 6h às 14h01 = 8h01 corridas - 1h = 7h01; com as 5h, passa de 12h
    expect(
      verificarApontamento(
        contexto({
          entradaMinuto: h(6),
          saidaMinuto: h(14, 1),
          outrosDoDia: [manha],
        }),
      ),
    ).toBe('O total do dia ultrapassa o limite de 12 horas trabalhadas.');
    // 6h às 14h = 8h corridas - 1h = 7h; com as 5h, fecha 12h
    expect(
      verificarApontamento(
        contexto({
          entradaMinuto: h(6),
          saidaMinuto: h(14),
          outrosDoDia: [manha],
        }),
      ),
    ).toBeNull();
  });

  it('D18: previsão maior que o saldo é recusada com os dois valores', () => {
    // 7h às 20h: 8h + 2h banco + 2h extra x 150% = 13h
    expect(
      verificarApontamento(
        contexto({
          entradaMinuto: h(7),
          saidaMinuto: h(20),
          saldoMinutos: h(4),
        }),
      ),
    ).toBe(
      'Saldo insuficiente na ordem de serviço: este registro pode consumir 13h e o saldo disponível é 4h. Procure a gestão da OS.',
    );
  });

  it('D18: previsão igual ao saldo é aceita', () => {
    expect(verificarApontamento(contexto({ saldoMinutos: h(8) }))).toBeNull();
  });

  it('AP-10: a previsão usa o percentual do contrato', () => {
    // 2h de extra a 200% = 4h; total 14h, saldo 13h59
    expect(
      verificarApontamento(
        contexto({
          entradaMinuto: h(7),
          saidaMinuto: h(20),
          percentualExtra: 200,
          saldoMinutos: h(13, 59),
        }),
      ),
    ).toMatch(/pode consumir 14h e o saldo disponível é 13h59/);
  });
});

describe('formato das horas nas mensagens', () => {
  it('D37: hora inteira sem minutos, senão com dois dígitos', () => {
    expect(formatarMinutos(h(8))).toBe('8h');
    expect(formatarMinutos(h(4, 5))).toBe('4h05');
    expect(formatarMinutos(-h(1, 30))).toBe('-1h30');
  });
});

describe('#29 limite de tamanho', () => {
  it('#29: descrição de até 1.000 caracteres passa; acima, é recusada', () => {
    expect(
      verificarApontamento(contexto({ descricao: 'a'.repeat(1000) })),
    ).toBeNull();
    expect(
      verificarApontamento(contexto({ descricao: 'a'.repeat(1001) })),
    ).toBe('A descrição das atividades pode ter no máximo 1.000 caracteres.');
  });
});
