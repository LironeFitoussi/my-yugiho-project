import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { JobInfo } from '@ygo/shared';
import { useEffect, useState } from 'react';
import { apiGet, apiSend } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';

const POLL_MS = 2_000;

/**
 * Asks the server to re-import one set from the catalog source, then follows the background
 * job until it ends. When it succeeds, the set's views are refreshed.
 */
export function useRefreshSet(setId: string) {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);

  const start = useMutation({
    mutationFn: () =>
      apiSend('POST', `/catalog/sets/${encodeURIComponent(setId)}/refresh`, JobInfo),
    onSuccess: (job) => {
      queryClient.setQueryData(queryKeys.jobs.detail(job.id), job);
      setJobId(job.id);
    },
  });

  const job = useQuery({
    queryKey: queryKeys.jobs.detail(jobId ?? ''),
    queryFn: ({ signal }) => apiGet(`/jobs/${jobId}`, JobInfo, { signal }),
    enabled: jobId !== null,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'queued' || status === 'running' ? POLL_MS : false;
    },
  });

  const succeeded = job.data?.status === 'succeeded';
  useEffect(() => {
    if (!succeeded) return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.me.set(setId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.catalog.all });
    void queryClient.invalidateQueries({ queryKey: [...queryKeys.me.all, 'catalog'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.me.trackedSets() });
  }, [succeeded, setId, queryClient]);

  return {
    start: () => start.mutate(),
    starting: start.isPending,
    startFailed: start.isError,
    job: jobId ? (job.data ?? null) : null,
  };
}
