import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { AuthProvider } from '../AuthContext';
import { ToastProvider } from '../components/Toast';
import Claim from './Claim';

const questions = [
  'What exact colour or colour combination is the item?',
  'What brand, model, or size markings are on it?'
];

vi.mock('../api', () => ({
  initToken: async () => {},
  getToken: () => null,
  setToken: () => {},
  api: vi.fn(async (path) => {
    if (path === '/claims/questions') return { questions };
    if (path === '/claims/mine') return { claims: [] };
    return {};
  })
}));

beforeEach(() => {
  vi.clearAllMocks();
});

function renderClaim(initialPath) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/claim" element={<Claim />} />
            <Route path="/claim/:reportId" element={<Claim />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

test('claim form lists every private verification question', async () => {
  renderClaim('/claim');
  expect(screen.getByText(/Claim verification/i)).toBeInTheDocument();
  await waitFor(() => {
    expect(screen.getByText(questions[0])).toBeInTheDocument();
  });
  expect(screen.getByText(questions[1])).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /submit claim/i })).toBeInTheDocument();
});

test('the report ID is prefilled from the route', async () => {
  renderClaim('/claim/TF-1234');
  const input = await screen.findByLabelText(/report id/i);
  expect(input).toHaveValue('TF-1234');
});