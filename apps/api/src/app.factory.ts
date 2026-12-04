import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import type { AppConfig } from './config/env.js';

export async function createApp(config: AppConfig): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule.forRoot(config), {
    logger: ['error', 'warn', 'log'],
  });
  return configureApp(app, config);
}

/** Settings shared by the real server and by tests that build the app from a testing module. */
export function configureApp(app: INestApplication, config: AppConfig): INestApplication {
  app.enableCors({ origin: config.webOrigins });
  app.enableShutdownHooks();
  return app;
}

export function buildOpenApi(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Yu-Gi-Oh! Collection API')
    .setDescription('REST API for the collection app. Send a Supabase access token as Bearer.')
    .setVersion('0.2.0')
    .addBearerAuth()
    .build();
  return SwaggerModule.createDocument(app, config);
}
