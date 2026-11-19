import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { ToastProvider } from '../components/Toast';
import Matches from './Matches';

const match = {
  id: 7,
  lostReportId: 'TF-LOST',
  foundReportId: 'TF-FOUND',
  lostTitle: 'Black wallet',
  foundTitle: 'Wallet found near library',
  scores: { image: 0.8, category: 1, text: 0.5, color: 1, location: 0.7, date: 0.9, combined: 0.81 },
  explanation: 'Category, colour and date agree.',
  status: 'suggested'
};

vi.mock('../api', () => ({
  initToken: async () => {},
  getToken: () => null,
  setToken: () => {},
  api: vi.fn(async () => ({ matches: [match] }))
}));

beforeEach(() => {
  vi.clearAllMocks();
});

test('match results show the combined score and a per-signal breakdown', async () => {
  render(
    <MemoryRouter>
      <ToastProvider>
        <Matches />
      </ToastProvider>
    </MemoryRouter>
  );
  await waitFor(() => {
    expect(screen.getByText(/81%/)).toBeInTheDocument();
  });
  expect(screen.getByText(/Black wallet/i)).toBeInTheDocument();
  expect(screen.getByText(/Photo 0.80/)).toBeInTheDocument();
  expect(screen.getByText(/not proof of ownership/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /accept suggestion/i })).toBeInTheDocument();
});

test('the ownership disclaimer explains that similarity is not proof', async () => {
  render(
    <MemoryRouter>
      <ToastProvider>
        <Matches />
      </ToastProvider>
    </MemoryRouter>
  );
  const note = await screen.findByText(/Scores measure similarity/i);
  expect(note).toBeInTheDocument();
});