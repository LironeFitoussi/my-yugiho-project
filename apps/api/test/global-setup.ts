import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';

/**
 * Prepares the test database: TEST_DATABASE_URL if set (CI uses a Postgres service),
 * otherwise a local throwaway cluster started by scripts/dev-postgres.sh.
 * Applies the real migrations without dropping anything; tests isolate themselves by using
 * fresh random user ids, and the catalog seed is idempotent.
 */
export default async function setup(project: TestProject) {
  let url = process.env.TEST_DATABASE_URL;
  if (!url) {
    const script = fileURLToPath(new URL('../../../scripts/dev-postgres.sh', import.meta.url));
    const out = execFileSync('bash', [script], { encoding: 'utf8' });
    url = /TEST_DATABASE_URL=(\S+)/.exec(out)?.[1];
    if (!url) throw new Error('Could not start a local Postgres for tests');
  }

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DIRECT_URL: url, DATABASE_URL: url },
    stdio: 'pipe',
    // On Windows npx is npx.cmd, which execFile only finds through a shell. Arguments are fixed.
    shell: process.platform === 'win32',
  });

  project.provide('databaseUrl', url);
}

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}
