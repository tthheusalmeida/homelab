import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';

import { SnackbarProvider } from '#components/Snackbar';
import { mockApi } from '#test/api-mock';
import { createTestQueryClient } from '#test/utils';

import { LockedChat } from './LockedChat';

describe('LockedChat', () => {
  it('when the plan does not include the chat, should explain it and offer to subscribe or go to the library', async () => {
    mockApi({});

    render(
      <QueryClientProvider client={createTestQueryClient()}>
        <SnackbarProvider>
          <MemoryRouter initialEntries={['/ai/chat']}>
            <Routes>
              <Route path="/ai/chat" element={<LockedChat />} />
              <Route path="/library" element={<p>biblioteca</p>} />
            </Routes>
          </MemoryRouter>
        </SnackbarProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Conversa' })).toBeInTheDocument();
    expect(screen.getByText('ai --chat')).toBeInTheDocument();
    expect(screen.getByText(/a ia busca nos seus resumos/i)).toBeInTheDocument();
    expect(screen.getByText('Plano Pro')).toBeInTheDocument();
    expect(screen.getByText('O chat com IA faz parte do plano Pro')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assinar o Pro' })).toBeInTheDocument();
    expect(screen.getByTestId('pro-wall-backdrop').textContent).toBe('');

    await userEvent.click(screen.getByRole('button', { name: 'Ir para páginas' }));

    expect(await screen.findByText('biblioteca')).toBeInTheDocument();
  });
});
