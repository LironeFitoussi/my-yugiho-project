import { mkdirSync, writeFileSync } from 'node:fs';
import { buildOpenApi, createApp } from './app.factory.js';

/** Writes the OpenAPI contract to dist/openapi.json for client generation. */
const app = await createApp();
await app.init();
mkdirSync('dist', { recursive: true });
writeFileSync('dist/openapi.json', JSON.stringify(buildOpenApi(app), null, 2));
await app.close();
console.log('Wrote dist/openapi.json');
