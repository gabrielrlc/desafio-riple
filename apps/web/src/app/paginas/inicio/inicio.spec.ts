import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Inicio } from './inicio';

describe('Inicio', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Inicio],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function status(fixture: { nativeElement: HTMLElement }): string {
    return fixture.nativeElement.querySelector('[data-testid="status-api"]')?.textContent?.trim() ?? '';
  }

  it('mostra que a API esta no ar quando o health responde ok', async () => {
    const fixture = TestBed.createComponent(Inicio);
    http.expectOne('/api/health').flush({ status: 'ok', database: 'up' });
    await fixture.whenStable();
    expect(status(fixture)).toBe('API e banco no ar');
  });

  it('mostra erro quando a API falha', async () => {
    const fixture = TestBed.createComponent(Inicio);
    http.expectOne('/api/health').flush(null, { status: 503, statusText: 'Service Unavailable' });
    await fixture.whenStable();
    expect(status(fixture)).toBe('API ou banco fora do ar');
  });
});
