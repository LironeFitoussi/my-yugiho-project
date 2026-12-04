import { z } from 'zod';

const Env = z
  .object({
    PORT: z.coerce.number().int().positive().default(3001),
    /** Comma-separated list of allowed browser origins. */
    WEB_ORIGIN: z.string().default('http://localhost:5173,http://localhost:4173'),
    /** Runtime connection (may be a pooler). */
    DATABASE_URL: z.url(),
    /** Supabase project URL, e.g. https://abcd.supabase.co */
    SUPABASE_URL: z.url(),
    /** Only for projects still on the legacy shared-secret JWT signing. */
    SUPABASE_JWT_SECRET: z.string().min(32).optional(),
    /** Where mirrored card and set images are stored (local disk store). */
    IMAGE_DIR: z.string().default('storage/images'),
    /** Run the background job worker in this process. */
    JOB_WORKER: z.enum(['on', 'off']).default('on'),
    /** Queue a catalog sync once a day (it is skipped when the source has not changed). */
    CATALOG_DAILY_SYNC: z.enum(['on', 'off']).default('on'),
    /** Queue a price sync once a day. */
    PRICE_DAILY_SYNC: z.enum(['on', 'off']).default('on'),
  })
  .transform((env) => ({
    ...env,
    webOrigins: env.WEB_ORIGIN.split(',').map((o) => o.trim()),
    supabaseUrl: env.SUPABASE_URL.replace(/\/+$/, ''),
  }));

export type AppConfig = z.infer<typeof Env>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  // Treat empty values (e.g. copied from .env.example) as unset.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''));
  const parsed = Env.safeParse(cleaned);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration. ${fields}`);
  }
  return parsed.data;
}

/** DI token for the validated configuration. */
export const APP_CONFIG = Symbol('APP_CONFIG');
