import { LimiteDeTentativas } from './tentativas.js';

describe('#32 limite de tentativas de login', () => {
  function limite() {
    let agora = 0;
    const l = new LimiteDeTentativas(5, 60_000, () => agora);
    return { l, avancar: (ms: number) => (agora += ms) };
  }

  it('#32: até 5 falhas no minuto passam; na sexta tentativa, bloqueia', () => {
    const { l } = limite();
    for (let i = 0; i < 5; i++) {
      expect(l.esperaEmSegundos('ana|1')).toBeNull();
      l.registrarFalha('ana|1');
    }
    expect(l.esperaEmSegundos('ana|1')).toBe(60);
  });

  it('#32: o bloqueio passa depois do intervalo', () => {
    const { l, avancar } = limite();
    for (let i = 0; i < 5; i++) l.registrarFalha('ana|1');
    avancar(45_000);
    expect(l.esperaEmSegundos('ana|1')).toBe(15);
    avancar(15_000);
    expect(l.esperaEmSegundos('ana|1')).toBeNull();
  });

  it('#32: o login certo zera as falhas; outra chave não é afetada', () => {
    const { l } = limite();
    for (let i = 0; i < 4; i++) l.registrarFalha('ana|1');
    l.limpar('ana|1');
    for (let i = 0; i < 4; i++) l.registrarFalha('ana|1');
    expect(l.esperaEmSegundos('ana|1')).toBeNull();
    for (let i = 0; i < 5; i++) l.registrarFalha('bia|1');
    expect(l.esperaEmSegundos('ana|1')).toBeNull();
  });
});
