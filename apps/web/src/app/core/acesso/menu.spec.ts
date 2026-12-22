import { menuDoUsuario, rotuloPerfil } from './menu';

const rotas = (perfis: Parameters<typeof menuDoUsuario>[0]) =>
  menuDoUsuario(perfis).map((i) => i.rota);

describe('menuDoUsuario', () => {
  it('P2 e P3: Administrador vê fornecedores e contratos separados e todas as telas de gestão', () => {
    expect(menuDoUsuario(['ADMIN'])).toEqual([
      { rota: 'fornecedores', titulo: 'Fornecedores' },
      { rota: 'contratos', titulo: 'Contratos' },
      { rota: 'pessoas', titulo: 'Pessoas' },
      { rota: 'os', titulo: 'Ordens de serviço' },
      { rota: 'validacao', titulo: 'Validação de horas' },
      { rota: 'periodos', titulo: 'Períodos' },
      { rota: 'faturamento', titulo: 'Faturamento' },
    ]);
  });

  it('P3: Administrador não tem as telas do profissional', () => {
    expect(rotas(['ADMIN'])).not.toContain('apontar');
    expect(rotas(['ADMIN'])).not.toContain('meus');
  });

  it('Gestor vê OS, validação, períodos e faturamento', () => {
    expect(menuDoUsuario(['GESTOR'])).toEqual([
      { rota: 'os', titulo: 'Ordens de serviço' },
      { rota: 'validacao', titulo: 'Validação de horas' },
      { rota: 'periodos', titulo: 'Períodos' },
      { rota: 'faturamento', titulo: 'Faturamento' },
    ]);
  });

  it('Profissional vê registrar horas e meus apontamentos', () => {
    expect(menuDoUsuario(['ATE'])).toEqual([
      { rota: 'apontar', titulo: 'Registrar horas' },
      { rota: 'meus', titulo: 'Meus apontamentos' },
    ]);
  });

  it('AC-02: Gestor e Administrador juntam os itens sem repetir', () => {
    const itens = menuDoUsuario(['GESTOR', 'ADMIN']);
    expect(itens.map((i) => i.rota)).toEqual([
      'fornecedores',
      'contratos',
      'pessoas',
      'os',
      'validacao',
      'periodos',
      'faturamento',
    ]);
    expect(itens.filter((i) => i.titulo === 'Períodos')).toHaveLength(1);
  });

  it('sem perfil, menu vazio', () => {
    expect(rotas([])).toEqual([]);
  });

  it('rotula os perfis', () => {
    expect(rotuloPerfil('ADMIN')).toBe('Administrador');
    expect(rotuloPerfil('GESTOR')).toBe('Gestor');
    expect(rotuloPerfil('ATE')).toBe('Profissional');
  });
});
