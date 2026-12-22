import { menuDoUsuario, rotuloPerfil } from './menu';

const rotas = (perfis: Parameters<typeof menuDoUsuario>[0]) =>
  menuDoUsuario(perfis).map((i) => i.rota);

describe('menuDoUsuario', () => {
  it('Administrador vê cadastros, pessoas e períodos', () => {
    expect(menuDoUsuario(['ADMIN'])).toEqual([
      { rota: 'cadastros', titulo: 'Fornecedores e contratos' },
      { rota: 'pessoas', titulo: 'Pessoas' },
      { rota: 'periodos', titulo: 'Períodos' },
    ]);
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

  it('AC-02: Gestor e Administrador juntam os itens sem repetir Períodos', () => {
    const itens = menuDoUsuario(['GESTOR', 'ADMIN']);
    expect(itens.map((i) => i.rota)).toEqual([
      'cadastros',
      'pessoas',
      'periodos',
      'os',
      'validacao',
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
