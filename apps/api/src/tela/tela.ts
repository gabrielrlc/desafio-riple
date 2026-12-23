import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

/** DEP-01: GET/HEAD fora de /api devolvem o index.html do Angular. */
export function ehRotaDaTela(metodo: string, caminho: string): boolean {
  if (metodo !== 'GET' && metodo !== 'HEAD') return false;
  return caminho !== '/api' && !caminho.startsWith('/api/');
}

/** DEP-02: a hospedagem informa a porta em PORT; localmente vale API_PORT. */
export function portaDaApi(env: Record<string, string | undefined>): number {
  return Number(env['PORT'] ?? env['API_PORT'] ?? 3000);
}

/**
 * Quando existe o build da tela (WEB_DIST ou apps/web/dist/web/browser),
 * a própria API entrega os arquivos e as rotas do Angular. Em
 * desenvolvimento o build não existe e nada muda: a tela segue no ng serve.
 */
export function entregarTela(
  app: NestExpressApplication,
  pasta?: string,
): boolean {
  const raiz = resolve(
    pasta ?? join(process.cwd(), '..', 'web', 'dist', 'web', 'browser'),
  );
  const indice = join(raiz, 'index.html');
  if (!existsSync(indice)) return false;
  app.useStaticAssets(raiz, { index: false, maxAge: '1h' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!ehRotaDaTela(req.method, req.path)) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indice);
  });
  return true;
}
