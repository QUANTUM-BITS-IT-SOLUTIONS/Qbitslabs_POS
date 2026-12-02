import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';

function renderWithRouter(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe('UI primitives', () => {
  it('renders a button and handles click', async () => {
    const user = userEvent.setup();
    let clicked = 0;
    render(<Button onClick={() => clicked++}>Save</Button>);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(clicked).toBe(1);
  });

  it('renders disabled button', () => {
    render(<Button disabled>Disabled</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('input accepts typing', async () => {
    const user = userEvent.setup();
    render(<Input placeholder="Search" />);
    await user.type(screen.getByPlaceholderText('Search'), 'milk');
    expect(screen.getByPlaceholderText('Search')).toHaveValue('milk');
  });
});

describe('common components', () => {
  it('PageHeader renders title, description and demo badge', () => {
    renderWithRouter(<PageHeader title="Products" description="Manage catalogue" />);
    expect(screen.getByText('Products')).toBeInTheDocument();
    expect(screen.getByText('Manage catalogue')).toBeInTheDocument();
    expect(screen.getByText('Demo data')).toBeInTheDocument();
  });

  it('EmptyState renders title and description', () => {
    render(<EmptyState title="No products" description="Add one" />);
    expect(screen.getByText('No products')).toBeInTheDocument();
  });
});
