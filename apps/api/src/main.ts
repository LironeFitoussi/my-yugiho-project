import { SwaggerModule } from '@nestjs/swagger';
import { buildOpenApi, createApp } from './app.factory.js';

const port = Number(process.env.PORT ?? 3001);
const app = await createApp({ webOrigin: process.env.WEB_ORIGIN });
SwaggerModule.setup('docs', app, buildOpenApi(app));
await app.listen(port);
console.log(`API listening on http://localhost:${port} (docs at /docs)`);
