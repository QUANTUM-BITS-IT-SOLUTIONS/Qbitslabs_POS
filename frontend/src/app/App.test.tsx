import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '@/app/App';
import { useAuthStore } from '@/stores/authStore';
import { TooltipProvider } from '@/components/ui/tooltip';

const testUser = {
  id: 'user-1',
  name: 'Aarav Sharma',
  email: 'aarav@qbitslabs.in',
  role: 'Store Manager',
  status: 'active' as const,
  lastLoginAt: new Date().toISOString(),
};

beforeEach(() => {
  useAuthStore.setState({ user: testUser });
});

function renderApp(route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <TooltipProvider>
        <App />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('App routing', () => {
  it('renders dashboard at /', async () => {
    renderApp('/');
    await waitFor(() => expect(document.querySelector('.page-container')).toBeTruthy());
    expect(screen.getAllByText(/Dashboard|Sales|Overview/i).length).toBeGreaterThan(0);
  });

  it('renders POS billing at /pos', async () => {
    renderApp('/pos');
    await waitFor(() =>
      expect(document.body.textContent).toMatch(/Complete Sale|Bill|POS/i),
    );
  });

  it('renders products page at /catalogue/products', async () => {
    renderApp('/catalogue/products');
    await waitFor(() => expect(document.body.textContent).toMatch(/Product/i));
  });

  it('navigates via sidebar link', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await waitFor(() =>
      expect(screen.getAllByRole('link', { name: /POS Billing/i }).length).toBeGreaterThan(0),
    );
    await user.click(screen.getAllByRole('link', { name: /POS Billing/i })[0]);
    await waitFor(() => expect(document.body.textContent).toMatch(/Complete Sale|Bill|POS/i));
  });
});
