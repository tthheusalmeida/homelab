import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { SnackbarProvider } from '#components/Snackbar';
import { IpcChannels } from '#shared/channels';
import type { AccountDaily } from '#shared/contracts/account';
import { accountState } from '#test/account-fixtures';
import { mockApi, ok } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import type { JobType } from '../../types/job.types';

import { JobTypeList } from './JobTypeList';

const jobTypes: JobType[] = [
  { type: 'pdf-to-summary', label: 'PDF para resumo', description: 'Resume um PDF.' },
  { type: 'video-to-transcript', label: 'Vídeo para transcrição', description: 'Transcreve.' },
  { type: 'video-to-summary', label: 'Vídeo para resumo', description: 'Resume um vídeo.' },
];

const NO_USE: AccountDaily['byFeature'] = {
  summary: 0,
  infographic: 0,
  mindmap: 0,
  videoTranscription: 0,
  videoSummary: 0,
};

function renderList(daily: AccountDaily | null) {
  const invoke = mockApi({
    [IpcChannels.account.state]: () => ok(accountState({ daily })),
    [IpcChannels.account.checkout]: () => ok(undefined),
  });
  const onSelect = vi.fn();

  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <SnackbarProvider>
        <MemoryRouter initialEntries={['/jobs/create']}>
          <Routes>
            <Route path="/jobs/create" element={<JobTypeList jobTypes={jobTypes} onSelect={onSelect} />} />
            <Route path="/jobs/track" element={<p>andamento</p>} />
          </Routes>
        </MemoryRouter>
      </SnackbarProvider>
    </QueryClientProvider>,
  );

  return { invoke, onSelect };
}

describe('JobTypeList lock', () => {
  it('when nothing was used and nothing is running, should lock no card', async () => {
    renderList({ limit: 1, used: 0, byFeature: NO_USE, inProgress: false });

    await screen.findAllByRole('button', { name: /criar/i });

    expect(screen.queryByTestId('card-lock')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /criar/i })).toHaveLength(3);
  });

  it('when a creation is running, should blur every card and offer to see the progress', async () => {
    renderList({ limit: 1, used: 1, byFeature: { ...NO_USE, summary: 1 }, inProgress: true });

    expect(await screen.findAllByText('Criação em andamento')).toHaveLength(3);
    expect(screen.getAllByTestId('card-lock-backdrop')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /^criar/i })).not.toBeInTheDocument();

    await userEvent.click(screen.getAllByRole('button', { name: 'Ver andamento' })[0]);

    expect(await screen.findByText('andamento')).toBeInTheDocument();
  });

  it('when the quota of one kind was used, should lock only that card and offer the Pro', async () => {
    const { invoke } = renderList({
      limit: 1,
      used: 1,
      byFeature: { ...NO_USE, summary: 1 },
      inProgress: false,
    });

    expect(await screen.findByText('Já criou hoje')).toBeInTheDocument();
    expect(screen.getAllByTestId('card-lock')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^criar/i })).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'Assinar o Pro' }));

    await waitFor(() => expect(invoke).toHaveBeenCalledWith(IpcChannels.account.checkout));
  });

  it('when a card is locked, should keep it out of reach of click and keyboard', async () => {
    const { onSelect } = renderList({ limit: 1, used: 1, byFeature: { ...NO_USE, summary: 1 }, inProgress: false });

    const backdrop = await screen.findByTestId('card-lock-backdrop');

    expect(backdrop).toHaveAttribute('inert');
    expect(backdrop).toHaveAttribute('aria-hidden', 'true');
    expect(backdrop).toHaveClass('blur-[5px]', 'pointer-events-none');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('when on Pro (no limit), should lock nothing even with a creation running', async () => {
    renderList({ limit: null, used: 3, byFeature: { ...NO_USE, summary: 3 }, inProgress: true });

    await screen.findAllByRole('button', { name: /criar/i });

    expect(screen.queryByTestId('card-lock')).not.toBeInTheDocument();
  });
});
