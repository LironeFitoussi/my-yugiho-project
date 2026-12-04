import { z } from 'zod';

export const ApiError = z.object({
  statusCode: z.number().int(),
  message: z.string(),
  issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ApiError = z.infer<typeof ApiError>;

export const listOf = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    total: z.number().int().nonnegative(),
  });

export type ListResponse<T> = { items: T[]; total: number };

/** One page of a server-side paginated list. `total` counts every match, not just this page. */
export const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
  });

export type PageResponse<T> = { items: T[]; total: number; page: number; pageSize: number };

/** Query params shared by paginated endpoints (1-based page). */
export const PageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
});

export const HealthResponse = z.object({
  status: z.literal('ok'),
  database: z.literal('up'),
});
export type HealthResponse = z.infer<typeof HealthResponse>;
