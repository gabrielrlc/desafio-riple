export type Perfil = 'ADMIN' | 'GESTOR' | 'ATE';

export interface ItemMenu {
  rota: string;
  titulo: string;
}

/**
 * Itens do menu de cada perfil, na ordem do protótipo v5. P2: fornecedores e
 * contratos em telas separadas. P3: o administrador tem todas as telas de gestão.
 */
export const MENU_POR_PERFIL: Readonly<Record<Perfil, readonly ItemMenu[]>> = {
  ADMIN: [
    { rota: 'fornecedores', titulo: 'Fornecedores' },
    { rota: 'contratos', titulo: 'Contratos' },
    { rota: 'pessoas', titulo: 'Pessoas' },
    { rota: 'os', titulo: 'Ordens de serviço' },
    { rota: 'validacao', titulo: 'Validação de horas' },
    { rota: 'periodos', titulo: 'Períodos' },
    { rota: 'faturamento', titulo: 'Faturamento' },
  ],
  GESTOR: [
    { rota: 'os', titulo: 'Ordens de serviço' },
    { rota: 'validacao', titulo: 'Validação de horas' },
    { rota: 'periodos', titulo: 'Períodos' },
    { rota: 'faturamento', titulo: 'Faturamento' },
  ],
  ATE: [
    { rota: 'apontar', titulo: 'Registrar horas' },
    { rota: 'meus', titulo: 'Meus apontamentos' },
  ],
};

const ORDEM_PERFIS: readonly Perfil[] = ['ADMIN', 'GESTOR', 'ATE'];

const ROTULOS: Readonly<Record<Perfil, string>> = {
  ADMIN: 'Administrador',
  GESTOR: 'Gestor',
  ATE: 'Profissional',
};

/** Junta os itens de todos os perfis da pessoa, sem repetir rota (AC-02). */
export function menuDoUsuario(perfis: readonly Perfil[]): ItemMenu[] {
  const itens: ItemMenu[] = [];
  const vistas = new Set<string>();
  for (const perfil of ORDEM_PERFIS) {
    if (!perfis.includes(perfil)) continue;
    for (const item of MENU_POR_PERFIL[perfil]) {
      if (vistas.has(item.rota)) continue;
      vistas.add(item.rota);
      itens.push({ ...item });
    }
  }
  return itens;
}

/** Todos os itens de menu existentes, sem repetir, com os perfis que os têm. */
export function itensComPerfis(): (ItemMenu & { perfis: Perfil[] })[] {
  return menuDoUsuario(ORDEM_PERFIS).map((item) => ({
    ...item,
    perfis: ORDEM_PERFIS.filter((p) => MENU_POR_PERFIL[p].some((i) => i.rota === item.rota)),
  }));
}

export function rotuloPerfil(perfil: Perfil): string {
  return ROTULOS[perfil];
}
