import { fireEvent, render, screen } from '@testing-library/react';
import type { JobInfo } from '@ygo/shared';
import { describe, expect, it, vi } from 'vitest';
import { SetRefreshControl } from './set-refresh-control';

const job = (patch: Partial<JobInfo>): JobInfo => ({
  id: 'j1',
  type: 'catalog.refresh-set',
  status: 'queued',
  attempts: 0,
  lastError: null,
  createdAt: '2026-12-04T10:00:00Z',
  finishedAt: null,
  ...patch,
});

const view = (props: Partial<Parameters<typeof SetRefreshControl>[0]>) =>
  render(
    <SetRefreshControl
      job={null}
      starting={false}
      startFailed={false}
      onStart={() => {}}
      {...props}
    />,
  );

const button = () => screen.getByRole('button', { name: /check the source/i });

describe('SetRefreshControl', () => {
  it('starts a check', () => {
    const onStart = vi.fn();
    view({ onStart });
    fireEvent.click(button());
    expect(onStart).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('is busy while the job waits or runs', () => {
    view({ job: job({ status: 'running' }) });
    expect(button()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Checking the source…');
  });

  it('says when the source is failing and it will retry', () => {
    view({ job: job({ status: 'queued', attempts: 1, lastError: 'HTTP 503' }) });
    expect(screen.getByRole('status')).toHaveTextContent(/retrying automatically/);
  });

  it('reports the outcome and allows another try', () => {
    const { unmount } = view({ job: job({ status: 'succeeded' }) });
    expect(screen.getByRole('status')).toHaveTextContent(/what the source has/);
    unmount();
    view({ job: job({ status: 'failed', lastError: 'offline' }) });
    expect(button()).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent(/Could not reach the source/);
  });
});
