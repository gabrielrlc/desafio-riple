import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { entregarTela, portaDaApi } from './tela/tela.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  // Atrás do proxy da hospedagem, o IP real vem no X-Forwarded-For (usado no limite de login).
  app.set('trust proxy', 1);
  app.enableCors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:4200' });
  app.enableShutdownHooks();
  entregarTela(app, process.env.WEB_DIST);
  await app.listen(portaDaApi(process.env));
}
await bootstrap();
