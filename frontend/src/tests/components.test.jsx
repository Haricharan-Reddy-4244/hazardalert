import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { PriorityBadge } from '../components/ui/Badges';
import { PriorityBreakdownCard } from '../components/hazards/PriorityBreakdownCard';

vi.mock('../api/authApi', () => ({
  authApi: {
    me: vi.fn().mockRejectedValue(new Error('not authenticated')),
    login: vi.fn(),
    register: vi.fn()
  }
}));

function renderWithProviders(ui, initialRoute = '/') {
  return render(
    <MemoryRouter
      initialEntries={[initialRoute]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Auth Pages Validation', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('shows inline validation error on empty login submit', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, '/login');

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/email address and password/i);
  });

  it('rejects weak password and mismatched confirm password on registration', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />, '/register');

    await user.type(screen.getByLabelText(/full name/i), 'Asha Rao');
    await user.type(screen.getByLabelText(/email address/i), 'asha@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'weak');
    await user.type(screen.getByLabelText(/confirm password/i), 'weak');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/8\+ characters/i);

    await user.clear(screen.getByLabelText(/^password$/i));
    await user.clear(screen.getByLabelText(/confirm password/i));
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass1');
    await user.type(screen.getByLabelText(/confirm password/i), 'Different1');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/do not match/i);
    });
  });
});

describe('Priority UI Components', () => {
  it('renders priority badge with score and band', () => {
    render(<PriorityBadge band="Critical" score={86} />);
    expect(screen.getByText(/Critical/i)).toBeInTheDocument();
    expect(screen.getByText(/86/)).toBeInTheDocument();
  });

  it('renders honest vulnerability source note inside PriorityBreakdownCard', () => {
    render(
      <PriorityBreakdownCard
        score={81}
        band="Critical"
        breakdown={{
          severity: { points: 40, max: 40, value: 'critical' },
          verification: { points: 20, max: 25, confirmVotes: 3, disputeVotes: 0, verifiedBonus: 5 },
          age: { points: 6, max: 20, ageDays: 3, isTerminal: false },
          vulnerability: {
            points: 15,
            max: 15,
            status: 'matched',
            place: { name: 'Gandhi Hospital', type: 'hospital' },
            distanceMeters: 110
          }
        }}
      />
    );

    expect(screen.getByText(/Gandhi Hospital/i)).toBeInTheDocument();
    expect(screen.getByText(/static curated Hyderabad subset/i)).toBeInTheDocument();
    expect(screen.getByText('40 / 40')).toBeInTheDocument();
  });
});
