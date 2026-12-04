import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JobInfo } from '@ygo/shared';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { JobHandlers } from '../src/jobs/job-handlers.js';
import { JobQueue } from '../src/jobs/job-queue.js';
import { JobWorker } from '../src/jobs/job-worker.js';
import { buildApp, newUserId, ownerClient, tokenFor } from './helpers.js';

let app: INestApplication;
let db: PrismaClient;
let queue: JobQueue;
let worker: JobWorker;
let handlers: JobHandlers;

// The test database is shared and persists, so every job type here is unique to this run.
const type = (name: string) => `test.${name}.${randomUUID()}`;

beforeAll(async () => {
  app = await buildApp();
  db = ownerClient();
  queue = app.get(JobQueue);
  worker = app.get(JobWorker);
  handlers = app.get(JobHandlers);
});

afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('job queue', () => {
  it('runs a job and records its result', async () => {
    const t = type('ok');
    handlers.register(t, async (payload) => ({ echoed: payload }));
    const job = await queue.enqueue(t, { n: 1 }, { pendingKey: `${t}:key` });
    expect(job.status).toBe('queued');

    const done = await worker.runOnce([t]);
    expect(done).toMatchObject({
      id: job.id,
      status: 'succeeded',
      attempts: 1,
      result: { echoed: { n: 1 } },
      pendingKey: null,
    });
    expect(done?.finishedAt).toBeInstanceOf(Date);
    expect(await worker.runOnce([t])).toBeNull();
  });

  it('keeps one pending job per key, and allows a new one once it finished', async () => {
    const t = type('dedupe');
    handlers.register(t, async () => null);
    const a = await queue.enqueue(t, {}, { pendingKey: `${t}:k` });
    const b = await queue.enqueue(t, {}, { pendingKey: `${t}:k` });
    expect(b.id).toBe(a.id);
    await worker.runOnce([t]);
    const c = await queue.enqueue(t, {}, { pendingKey: `${t}:k` });
    expect(c.id).not.toBe(a.id);
  });

  it('runs a scheduled occurrence only once, ever', async () => {
    const t = type('schedule');
    handlers.register(t, async () => null);
    const a = await queue.enqueue(t, {}, { scheduleKey: `${t}:2026-12-04` });
    await worker.runOnce([t]);
    const b = await queue.enqueue(t, {}, { scheduleKey: `${t}:2026-12-04` });
    expect(b).toMatchObject({ id: a.id, status: 'succeeded' });
  });

  it('retries with backoff, then fails for good after the last attempt', async () => {
    const t = type('flaky');
    handlers.register(t, async () => {
      throw new Error('source unavailable');
    });
    const job = await queue.enqueue(t, {}, { maxAttempts: 2, pendingKey: `${t}:k` });

    const first = await worker.runOnce([t]);
    expect(first).toMatchObject({ status: 'queued', attempts: 1, lastError: 'source unavailable' });
    expect(first!.runAfter.getTime()).toBeGreaterThan(Date.now());
    expect(await worker.runOnce([t])).toBeNull(); // not due yet

    // Make it due (well in the past: the app clock may run ahead of the database clock).
    await db.job.update({
      where: { id: job.id },
      data: { runAfter: new Date(Date.now() - 60_000) },
    });
    const second = await worker.runOnce([t]);
    expect(second).toMatchObject({ status: 'failed', attempts: 2, pendingKey: null });
  });

  it('fails a job nobody handles without retrying', async () => {
    const t = type('unhandled');
    await queue.enqueue(t, {}, { maxAttempts: 5 });
    expect(await worker.runOnce([t])).toMatchObject({
      status: 'failed',
      attempts: 1,
      lastError: `No handler for job type ${t}`,
    });
  });

  it('recovers a job left running by a worker that died', async () => {
    const t = type('stale');
    handlers.register(t, async () => 'recovered');
    const job = await queue.enqueue(t, {});
    await db.job.update({
      where: { id: job.id },
      data: { status: 'running', attempts: 1, lockedAt: new Date(Date.now() - 60 * 60_000) },
    });
    expect(await worker.runOnce([t])).toMatchObject({
      id: job.id,
      status: 'succeeded',
      attempts: 2,
      result: 'recovered',
    });
  });

  it('never hands the same job to two workers', async () => {
    const t = type('parallel');
    let calls = 0;
    handlers.register(t, async () => {
      calls++;
      await new Promise((resolve) => setTimeout(resolve, 50));
      return null;
    });
    await Promise.all([queue.enqueue(t, {}), queue.enqueue(t, {})]);
    const results = await Promise.all([
      worker.runOnce([t]),
      worker.runOnce([t]),
      worker.runOnce([t]),
    ]);
    const ran = results.filter((r) => r !== null);
    expect(ran).toHaveLength(2);
    expect(new Set(ran.map((r) => r!.id)).size).toBe(2);
    expect(calls).toBe(2);
  });
});

describe('GET /jobs/:id', () => {
  it('shows a user their own job and hides other users’ private jobs', async () => {
    const owner = newUserId();
    const job = await queue.enqueue(type('private'), {}, { requestedBy: owner });
    const http = request(app.getHttpServer());

    const res = await http
      .get(`/jobs/${job.id}`)
      .set('Authorization', `Bearer ${await tokenFor(owner)}`)
      .expect(200);
    expect(JobInfo.parse(res.body)).toMatchObject({ id: job.id, status: 'queued', attempts: 0 });

    const stranger = `Bearer ${await tokenFor(newUserId())}`;
    await http.get(`/jobs/${job.id}`).set('Authorization', stranger).expect(404);
    await http.get('/jobs/not-a-uuid').set('Authorization', stranger).expect(404);
    await http.get(`/jobs/${job.id}`).expect(401);
  });
});

describe('daily catalog sync schedule', () => {
  it('queues one sync per day, from 03:00 UTC', async () => {
    const { CatalogJobs } = await import('../src/catalog/import/catalog-jobs.js');
    const jobs = app.get(CatalogJobs);
    // A far-future date keeps this independent of real scheduled jobs.
    const day = `2099-0${1 + Math.floor(Math.random() * 9)}-1${Math.floor(Math.random() * 9)}`;
    await db.job.deleteMany({ where: { scheduleKey: `catalog.sync:${day}` } });
    expect(await jobs.scheduleDailySync(new Date(`${day}T02:59:00Z`))).toBeNull();
    const first = await jobs.scheduleDailySync(new Date(`${day}T03:00:00Z`));
    const second = await jobs.scheduleDailySync(new Date(`${day}T15:00:00Z`));
    expect(first?.type).toBe('catalog.sync');
    expect(second?.id).toBe(first?.id);
    // Do not leave a real sync queued in the shared test database.
    await db.job.delete({ where: { id: first!.id } });
  });
});
