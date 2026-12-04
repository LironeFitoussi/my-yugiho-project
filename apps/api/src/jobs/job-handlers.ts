import { Injectable } from '@nestjs/common';

export type JobHandler = (payload: unknown) => Promise<unknown>;

/** Modules register what each job type does; the worker looks handlers up here. */
@Injectable()
export class JobHandlers {
  private readonly handlers = new Map<string, JobHandler>();

  register(type: string, handler: JobHandler) {
    if (this.handlers.has(type)) throw new Error(`Job type ${type} is already registered`);
    this.handlers.set(type, handler);
  }

  get(type: string): JobHandler | undefined {
    return this.handlers.get(type);
  }
}
