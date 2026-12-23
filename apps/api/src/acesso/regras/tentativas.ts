/**
 * #32: limite de senhas erradas por chave (e-mail e endereço de origem) numa
 * janela de tempo. Fica na memória do processo: basta para uma instância só.
 */
export class LimiteDeTentativas {
  private readonly falhas = new Map<string, number[]>();

  constructor(
    private readonly maximo = 5,
    private readonly janelaMs = 60_000,
    private readonly agora: () => number = Date.now,
  ) {}

  /** Segundos até poder tentar de novo, ou null se pode tentar agora. */
  esperaEmSegundos(chave: string): number | null {
    const recentes = this.recentes(chave);
    if (recentes.length < this.maximo) return null;
    const libera = recentes[recentes.length - this.maximo] + this.janelaMs;
    return Math.ceil((libera - this.agora()) / 1000);
  }

  registrarFalha(chave: string): void {
    this.falhas.set(chave, [...this.recentes(chave), this.agora()]);
  }

  limpar(chave: string): void {
    this.falhas.delete(chave);
  }

  private recentes(chave: string): number[] {
    const limite = this.agora() - this.janelaMs;
    const recentes = (this.falhas.get(chave) ?? []).filter((t) => t > limite);
    if (recentes.length) this.falhas.set(chave, recentes);
    else this.falhas.delete(chave);
    return recentes;
  }
}
