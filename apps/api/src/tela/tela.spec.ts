import { describe, expect, it } from 'vitest';
import { ehRotaDaTela, portaDaApi } from './tela.js';

describe('DEP-01 a tela e a API saem do mesmo endereço', () => {
  it('DEP-01 GET fora de /api devolve a tela (rotas do Angular)', () => {
    expect(ehRotaDaTela('GET', '/')).toBe(true);
    expect(ehRotaDaTela('GET', '/validacao')).toBe(true);
    expect(ehRotaDaTela('GET', '/os/123')).toBe(true);
  });

  it('DEP-01 caminhos da API nunca caem na tela', () => {
    expect(ehRotaDaTela('GET', '/api')).toBe(false);
    expect(ehRotaDaTela('GET', '/api/health')).toBe(false);
    expect(ehRotaDaTela('GET', '/api/rota-que-nao-existe')).toBe(false);
  });

  it('DEP-01 só GET e HEAD recebem a tela', () => {
    expect(ehRotaDaTela('HEAD', '/entrar')).toBe(true);
    expect(ehRotaDaTela('POST', '/entrar')).toBe(false);
    expect(ehRotaDaTela('DELETE', '/os')).toBe(false);
  });

  it('DEP-01 "/apiario" não é confundido com a API', () => {
    expect(ehRotaDaTela('GET', '/apiario')).toBe(true);
  });
});

describe('DEP-02 porta', () => {
  it('DEP-02 usa PORT do serviço de hospedagem quando existe', () => {
    expect(portaDaApi({ PORT: '10000', API_PORT: '3000' })).toBe(10000);
  });

  it('DEP-02 cai para API_PORT e depois para 3000', () => {
    expect(portaDaApi({ API_PORT: '3100' })).toBe(3100);
    expect(portaDaApi({})).toBe(3000);
  });
});
