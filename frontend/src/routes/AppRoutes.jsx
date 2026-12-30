import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { MapExplorerPage } from '../pages/MapExplorerPage';
import { CitizenDashboardPage } from '../pages/CitizenDashboardPage';
import { ReportHazardPage } from '../pages/ReportHazardPage';
import { HazardDetailsPage } from '../pages/HazardDetailsPage';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { AdminRoute, ProtectedRoute } from '../components/guards/ProtectedRoute';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/map" element={<MapExplorerPage />} />
      <Route path="/hazards/:id" element={<HazardDetailsPage />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <CitizenDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report"
        element={
          <ProtectedRoute>
            <ReportHazardPage mode="create" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hazards/:id/edit"
        element={
          <ProtectedRoute>
            <ReportHazardPage mode="edit" />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminDashboardPage />
          </AdminRoute>
        }
      />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
