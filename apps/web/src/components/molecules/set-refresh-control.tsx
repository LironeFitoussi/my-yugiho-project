import type { JobInfo } from '@ygo/shared';
import { RefreshCwIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Button and live status for re-checking a set against the catalog source. */
export function SetRefreshControl({
  job,
  starting,
  startFailed,
  onStart,
}: {
  job: JobInfo | null;
  starting: boolean;
  startFailed: boolean;
  onStart: () => void;
}) {
  const busy = starting || job?.status === 'queued' || job?.status === 'running';
  const status = startFailed
    ? 'Could not start the check. Please try again.'
    : job?.status === 'queued' && job.lastError
      ? 'The source is not answering; retrying automatically.'
      : busy
        ? 'Checking the source…'
        : job?.status === 'succeeded'
          ? 'Checked. The list above is what the source has.'
          : job?.status === 'failed'
            ? 'Could not reach the source. Please try again later.'
            : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" onClick={onStart} disabled={busy}>
        <RefreshCwIcon className={busy ? 'animate-spin' : undefined} aria-hidden="true" />
        Check the source for the full list
      </Button>
      <span role="status" aria-live="polite">
        {status}
      </span>
    </div>
  );
}
