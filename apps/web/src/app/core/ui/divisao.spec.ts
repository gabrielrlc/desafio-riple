import { TestBed } from '@angular/core/testing';
import { Divisao } from './divisao';

function montar(banco: number, extra: number, percentual?: number): HTMLElement {
  const f = TestBed.createComponent(Divisao);
  f.componentRef.setInput('banco', banco);
  f.componentRef.setInput('extra', extra);
  if (percentual !== undefined) f.componentRef.setInput('percentual', percentual);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('Divisao (D55: banco e extra em etiquetas)', () => {
  it('dia sem banco nem extra mostra só um traço', () => {
    const el = montar(0, 0);
    expect(el.querySelectorAll('.chip.banco, .chip.extra').length).toBe(0);
    expect(el.querySelector('.chip.nada')?.textContent?.trim()).toBe('—');
  });

  it('mostra o banco em azul e a extra em laranja, com o percentual', () => {
    const el = montar(120, 90, 150);
    expect(el.querySelector('.chip.banco')?.textContent?.trim()).toBe('2h banco');
    expect(el.querySelector('.chip.extra')?.textContent?.trim()).toBe('1h30 extra × 150%');
    expect(el.querySelector('.chip.nada')).toBeNull();
  });

  it('sem percentual, a extra aparece sem o multiplicador', () => {
    const el = montar(0, 60);
    expect(el.querySelector('.chip.extra')?.textContent?.trim()).toBe('1h extra');
    expect(el.querySelector('.chip.banco')).toBeNull();
  });
});
