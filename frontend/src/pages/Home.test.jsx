import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';

test('renders product headline and primary actions', () => {
  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );
  expect(screen.getByText(/Find it faster/i)).toBeInTheDocument();
  expect(screen.getByText(/Report lost item/i)).toBeInTheDocument();
  expect(screen.getByText(/Report found item/i)).toBeInTheDocument();
});
