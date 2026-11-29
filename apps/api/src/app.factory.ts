import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

/** Vite dev server and Vite preview. Override with a comma-separated WEB_ORIGIN. */
const DEFAULT_WEB_ORIGINS = ['http://localhost:5173', 'http://localhost:4173'];

export async function createApp(options: { webOrigin?: string } = {}): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
  const origins = options.webOrigin
    ? options.webOrigin.split(',').map((o) => o.trim())
    : DEFAULT_WEB_ORIGINS;
  app.enableCors({ origin: origins });
  app.enableShutdownHooks();
  return app;
}

export function buildOpenApi(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Yu-Gi-Oh! Collection API')
    .setDescription('REST API for the collection app. Phase 1 serves sample data.')
    .setVersion('0.1.0')
    .build();
  return SwaggerModule.createDocument(app, config);
}
