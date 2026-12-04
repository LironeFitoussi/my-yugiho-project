import { mkdirSync, writeFileSync } from 'node:fs';
import { buildOpenApi, createApp } from './app.factory.js';
import { loadConfig } from './config/env.js';

/**
 * Writes the OpenAPI contract to dist/openapi.json for client generation. No database
 * connection is opened, so placeholder settings are fine.
 */
const app = await createApp(
  loadConfig({
    DATABASE_URL: 'postgresql://openapi@localhost/openapi',
    SUPABASE_URL: 'https://example.supabase.co',
  }),
);
await app.init();
mkdirSync('dist', { recursive: true });
writeFileSync('dist/openapi.json', JSON.stringify(buildOpenApi(app), null, 2));
await app.close();
console.log('Wrote dist/openapi.json');
