import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { ProtectedRoute, AdminRoute } from '../components/guards/ProtectedRoute';
import { HazardCard } from '../components/hazards/HazardCard';
import { ErrorBanner } from '../components/ui/States';
import { LandingPage } from '../pages/LandingPage';
import { authApi } from '../api/authApi';
import { hazardApi } from '../api/hazardApi';
import { TOKEN_STORAGE_KEY } from '../api/axiosClient';

vi.mock('../api/authApi', () => ({
  authApi: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn()
  }
}));

vi.mock('../api/hazardApi', () => ({
  hazardApi: {
    publicStats: vi.fn()
  }
}));

function renderApp(ui, initialEntry = '/') {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Route Guards & Dashboard Components', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users from ProtectedRoute to /login', async () => {
    authApi.me.mockRejectedValue(new Error('unauth'));
    renderApp(
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <div>Secret Dashboard</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      '/dashboard'
    );

    expect(await screen.findByText('Login Screen')).toBeInTheDocument();
  });

  it('blocks citizen role inside AdminRoute', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-citizen-token');
    authApi.me.mockResolvedValue({
      user: { id: 'u1', name: 'Citizen User', email: 'c@test.com', role: 'citizen' },
      stats: { reportsCount: 1, resolvedCount: 0, votesGiven: 2 }
    });

    renderApp(
      <Routes>
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <div>Admin Console Content</div>
            </AdminRoute>
          }
        />
      </Routes>,
      '/admin'
    );

    expect(await screen.findByText(/administrator access required/i)).toBeInTheDocument();
    expect(screen.queryByText('Admin Console Content')).not.toBeInTheDocument();
  });

  it('renders AdminRoute content for authenticated admin role', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-admin-token');
    authApi.me.mockResolvedValue({
      user: { id: 'a1', name: 'Admin User', email: 'a@test.com', role: 'admin' },
      stats: { reportsCount: 0, resolvedCount: 0, votesGiven: 0 }
    });

    renderApp(
      <Routes>
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <div>Admin Console Content</div>
            </AdminRoute>
          }
        />
      </Routes>,
      '/admin'
    );

    expect(await screen.findByText('Admin Console Content')).toBeInTheDocument();
  });

  it('renders HazardCard metadata and links to detail page', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <HazardCard
          hazard={{
            id: '507f1f77bcf86cd799439011',
            title: 'Open manhole near Gandhi Hospital gate',
            description: 'Missing storm grate outside main exit.',
            category: 'open_manhole',
            severity: 'critical',
            status: 'verified',
            priorityBand: 'Critical',
            priorityScore: 86,
            address: 'Musheerabad, Hyderabad',
            confirmCount: 4,
            disputeCount: 0,
            createdAt: new Date().toISOString()
          }}
        />
      </MemoryRouter>
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/hazards/507f1f77bcf86cd799439011');
    expect(screen.getByText('Open Manhole')).toBeInTheDocument();
    expect(screen.getByText(/Critical/)).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('displays live database metrics on LandingPage', async () => {
    authApi.me.mockRejectedValue(new Error('anon'));
    hazardApi.publicStats.mockResolvedValue({
      stats: { total: 14, active: 11, critical: 3, resolved: 2, resolutionRate: 14 }
    });

    renderApp(<LandingPage />, '/');

    expect(await screen.findByText('14')).toBeInTheDocument();
    expect(screen.getByText('14%')).toBeInTheDocument();
    expect(screen.getByText(/no black-box rankings/i)).toBeInTheDocument();
  });

  it('shows graceful fallback when LandingPage stats request fails', async () => {
    authApi.me.mockRejectedValue(new Error('anon'));
    hazardApi.publicStats.mockRejectedValue(new Error('offline'));

    renderApp(<LandingPage />, '/');

    expect(
      await screen.findByText(/live report counts appear once the api server is connected/i)
    ).toBeInTheDocument();
  });

  it('renders loading state before redirecting while auth is still resolving', () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'pending-token');
    authApi.me.mockReturnValue(new Promise(() => {}));

    renderApp(
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <div>Secret Dashboard</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      '/dashboard'
    );

    expect(screen.getByText(/checking your session/i)).toBeInTheDocument();
    expect(screen.queryByText('Login Screen')).not.toBeInTheDocument();
    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();
  });

  it('invokes Retry callback on ErrorBanner click', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorBanner message="Network request failed" onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Network request failed');
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
