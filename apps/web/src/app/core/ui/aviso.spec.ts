import { TestBed } from '@angular/core/testing';
import { Aviso } from '../api/erro';
import { AvisoFlutuante } from './aviso';

function montar(aviso: Aviso | null) {
  const f = TestBed.createComponent(AvisoFlutuante);
  f.componentRef.setInput('aviso', aviso);
  f.componentRef.setInput('testid', 'aviso-teste');
  f.detectChanges();
  return f;
}

describe('AvisoFlutuante (D58: aviso no canto da tela)', () => {
  afterEach(() => vi.useRealTimers());

  it('mostra o texto num aviso flutuante, com a cor do tipo', () => {
    const el = montar({ tipo: 'ok', texto: 'Fornecedor cadastrado.' }).nativeElement as HTMLElement;
    const msg = el.querySelector<HTMLElement>('[data-testid="aviso-teste"]')!;
    expect(msg.textContent?.trim()).toBe('Fornecedor cadastrado.');
    expect(msg.classList.contains('flutuante')).toBe(true);
    expect(msg.classList.contains('ok')).toBe(true);
    expect(msg.closest('.avisos')).not.toBeNull();
  });

  it('sem aviso, não mostra nada', () => {
    const el = montar(null).nativeElement as HTMLElement;
    expect(el.querySelector('.msg')).toBeNull();
  });

  it('o de sucesso some em 4 s e o de erro em 8 s', () => {
    vi.useFakeTimers();
    const ok = montar({ tipo: 'ok', texto: 'Feito.' });
    let fechouOk = false;
    ok.componentInstance.fechou.subscribe(() => (fechouOk = true));
    vi.advanceTimersByTime(3900);
    expect(fechouOk).toBe(false);
    vi.advanceTimersByTime(200);
    expect(fechouOk).toBe(true);

    const err = montar({ tipo: 'err', texto: 'Falhou.' });
    let fechouErr = false;
    err.componentInstance.fechou.subscribe(() => (fechouErr = true));
    vi.advanceTimersByTime(7900);
    expect(fechouErr).toBe(false);
    vi.advanceTimersByTime(200);
    expect(fechouErr).toBe(true);
  });
});
