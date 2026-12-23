/** #29: tamanho máximo dos textos livres, para nenhum texto quebrar as telas. */
export const LIMITE = {
  /** Descrição do apontamento, justificativa, motivo, objeto e descrição da OS. */
  texto: 1000,
  /** Nomes: pessoa, razão social, perfil, período; e o e-mail. */
  nome: 200,
  /** Número do contrato e da OS. */
  numero: 50,
} as const;

export const passaDe = (valor: string | null | undefined, limite: number) =>
  (valor ?? '').trim().length > limite;

/** "1.000" e "200", como aparecem nas mensagens. */
export const emTexto = (limite: number) => limite.toLocaleString('pt-BR');
