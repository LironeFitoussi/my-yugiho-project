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

export const HealthResponse = z.object({
  status: z.literal('ok'),
  dataSource: z.enum(['mock', 'database']),
});
export type HealthResponse = z.infer<typeof HealthResponse>;
