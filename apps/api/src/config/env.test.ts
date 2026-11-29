import { describe, expect, it } from 'vitest';
import { loadConfig } from './env.js';

describe('loadConfig', () => {
  const base = {
    DATABASE_URL: 'postgresql://u@localhost/db',
    SUPABASE_URL: 'https://x.supabase.co/',
  };

  it('applies defaults and normalises the Supabase URL', () => {
    const config = loadConfig(base);
    expect(config.PORT).toBe(3001);
    expect(config.supabaseUrl).toBe('https://x.supabase.co');
    expect(config.webOrigins).toEqual(['http://localhost:5173', 'http://localhost:4173']);
  });

  it('treats empty values as unset', () => {
    expect(
      loadConfig({ ...base, SUPABASE_JWT_SECRET: '', PORT: '' }).SUPABASE_JWT_SECRET,
    ).toBeUndefined();
  });

  it('names the missing settings without echoing values', () => {
    expect(() => loadConfig({ SUPABASE_URL: 'not a url' })).toThrow(/DATABASE_URL.*SUPABASE_URL/);
  });

  it('rejects a short legacy JWT secret', () => {
    expect(() => loadConfig({ ...base, SUPABASE_JWT_SECRET: 'short' })).toThrow(
      /SUPABASE_JWT_SECRET/,
    );
  });
});
