import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { ProtectedRoute, AdminRoute } from '../components/guards/ProtectedRoute';
import { HazardCard } from '../components/hazards/HazardCard';
import { PriorityBreakdownCard } from '../components/hazards/PriorityBreakdownCard';
import { PostRepairCheckCard } from '../components/hazards/PostRepairCheckCard';
import { DispatchPlannerCard } from '../components/admin/DispatchPlannerCard';
import { ErrorBanner } from '../components/ui/States';
import { LandingPage } from '../pages/LandingPage';
import { CitizenDashboardPage } from '../pages/CitizenDashboardPage';
import { authApi } from '../api/authApi';
import { hazardApi } from '../api/hazardApi';
import { adminApi } from '../api/adminApi';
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
    publicStats: vi.fn(),
    list: vi.fn()
  }
}));

vi.mock('../api/adminApi', () => ({
  adminApi: {
    dispatchPlan: vi.fn()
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

  it('recovers CitizenDashboardPage when Retry succeeds after initial API failure', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-citizen-token');
    authApi.me.mockResolvedValue({
      user: { id: 'c1', name: 'Asha Rao', email: 'asha@test.com', role: 'citizen', civicPoints: 20 },
      stats: { reportsCount: 1, resolvedCount: 0, votesGiven: 1 }
    });
    hazardApi.list
      .mockRejectedValueOnce(new Error('Temporary backend error'))
      .mockResolvedValueOnce({
        hazards: [
          {
            id: '507f1f77bcf86cd799439012',
            title: 'Recovered pothole report',
            description: 'Appears after user clicks Retry button.',
            category: 'pothole',
            severity: 'high',
            status: 'reported',
            priorityBand: 'High',
            priorityScore: 62,
            confirmCount: 1,
            disputeCount: 0,
            createdAt: new Date().toISOString()
          }
        ],
        pagination: { page: 1, limit: 9, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false }
      });

    renderApp(<CitizenDashboardPage />, '/dashboard');

    expect(await screen.findByRole('alert')).toHaveTextContent(/temporary backend error/i);
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Recovered pothole report')).toBeInTheDocument();
  });

  it('handles missing breakdown and not_covered vulnerability gracefully', () => {
    const { container } = render(
      <PriorityBreakdownCard score={8} band="Low" breakdown={null} />
    );
    expect(container.firstChild).toBeNull();

    render(
      <PriorityBreakdownCard
        score={8}
        band="Low"
        breakdown={{
          severity: { points: 8, max: 40, value: 'low' },
          verification: { points: 0, max: 25, confirmVotes: 0, disputeVotes: 0 },
          age: { points: 0, max: 20, ageDays: 0, isTerminal: false },
          vulnerability: { points: 0, max: 15, status: 'not_covered', place: null }
        }}
      />
    );
    expect(screen.getByText(/outside curated hyderabad reference zone/i)).toBeInTheDocument();
  });

  it('renders DispatchPlannerCard optimal plan vs FIFO/greedy baselines', async () => {
    adminApi.dispatchPlan.mockResolvedValue({
      algorithm: '0/1 Knapsack Dynamic Programming',
      crewUnits: 5,
      consideredHazards: 11,
      optimal: {
        count: 3,
        usedCrews: 4,
        remainingCrews: 1,
        totalRiskReduced: 243,
        selected: [
          {
            id: 'h1',
            title: 'Uncovered manhole beside Gandhi Hospital',
            category: 'open_manhole',
            priorityScore: 83,
            priorityBand: 'Critical',
            effortUnits: 1,
            address: 'Musheerabad'
          }
        ]
      },
      comparisons: {
        fifoRiskReduced: 170,
        fifoCount: 2,
        greedyRiskReduced: 220,
        greedyCount: 3,
        gainVsFifoPts: 73,
        gainVsFifoPct: 43,
        gainVsGreedyPts: 23
      },
      disclaimer: 'Effort units per category are configurable planning heuristics.'
    });

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <DispatchPlannerCard refreshKey={11} />
      </MemoryRouter>
    );

    expect(await screen.findByText('243')).toBeInTheDocument();
    expect(screen.getByText('+73')).toBeInTheDocument();
    expect(screen.getByText(/Uncovered manhole beside Gandhi Hospital/i)).toBeInTheDocument();
    expect(screen.getByText(/heuristic transparency/i)).toBeInTheDocument();
  });

  it('renders PostRepairCheckCard counts, reopened badge, and submits verdict with note', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(true);

    render(
      <PostRepairCheckCard
        hazardStatus="resolved"
        isAuthenticated
        submitting={false}
        onSubmit={onSubmit}
        repairData={{
          summary: {
            resolutionRound: 2,
            confirmedCount: 1,
            brokenCount: 2,
            reopenCount: 1,
            outcome: 'reopen',
            rules: { MIN_BROKEN_TO_REOPEN: 2, MIN_FIXED_TO_VERIFY: 2 }
          },
          myCheck: null,
          checks: [
            {
              id: 'rc1',
              verdict: 'still_broken',
              note: 'Patch cracked again after rain',
              resolutionRound: 2,
              checkerName: 'Asha Rao',
              createdAt: new Date().toISOString()
            }
          ]
        }}
      />
    );

    expect(screen.getByText(/Round #2 citizen audit/i)).toBeInTheDocument();
    expect(screen.getByText('Reopened ×1')).toBeInTheDocument();
    expect(screen.getByText('Auto-Reopened')).toBeInTheDocument();
    expect(screen.getByText('Confirmed Fixed: 1')).toBeInTheDocument();
    expect(screen.getByText('Still Broken: 2')).toBeInTheDocument();
    expect(screen.getByText(/Patch cracked again after rain/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/optional field note/i), 'Grate is loose again');
    await user.click(screen.getByRole('button', { name: /still broken — reopen/i }));

    expect(onSubmit).toHaveBeenCalledWith('still_broken', 'Grate is loose again');
  });
});
