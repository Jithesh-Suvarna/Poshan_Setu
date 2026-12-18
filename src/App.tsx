import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastContainer } from './components/UiPrimitives';
import { PublicLayout } from './layouts/PublicLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import type { UserRole } from './types';

import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { NutritionKnowledgePage } from './pages/public/NutritionKnowledgePage';
import { PublicRecipesPage } from './pages/public/PublicRecipesPage';
import { ParentAwarenessPage } from './pages/public/ParentAwarenessPage';
import { ContactPage } from './pages/public/ContactPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';

import { DashboardHome } from './pages/dashboard/DashboardHome';
import { ChildrenPage } from './pages/dashboard/ChildrenPage';
import { ChildProfilePage } from './pages/dashboard/ChildProfilePage';
import { GrowthMonitoringPage } from './pages/dashboard/GrowthMonitoringPage';
import { NutritionAnalysisPage } from './pages/dashboard/NutritionAnalysisPage';
import { MealPlannerPage } from './pages/dashboard/MealPlannerPage';
import { FoodDatabasePage } from './pages/dashboard/FoodDatabasePage';
import { RecipesPage } from './pages/dashboard/RecipesPage';
import { MealDistributionPage } from './pages/dashboard/MealDistributionPage';
import { ReportsPage } from './pages/dashboard/ReportsPage';
import { NotificationsPage } from './pages/dashboard/NotificationsPage';
import { SettingsPage } from './pages/dashboard/SettingsPage';
import { AdminCentresPage, AdminDatasetsPage, AdminUsersPage } from './pages/dashboard/AdminPages';

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/app/dashboard" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Website Routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/nutrition-knowledge" element={<NutritionKnowledgePage />} />
            <Route path="/recipes" element={<PublicRecipesPage />} />
            <Route path="/parent-awareness" element={<ParentAwarenessPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Authenticated Role-Protected Workspace Routes */}
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardHome />} />
            <Route path="children" element={<ChildrenPage />} />
            <Route path="children/:id" element={<ChildProfilePage />} />
            <Route path="growth" element={<GrowthMonitoringPage />} />
            <Route
              path="nutrition-analysis"
              element={
                <ProtectedRoute allowedRoles={['admin', 'worker']}>
                  <NutritionAnalysisPage />
                </ProtectedRoute>
              }
            />
            <Route path="meal-planner" element={<MealPlannerPage />} />
            <Route
              path="foods"
              element={
                <ProtectedRoute allowedRoles={['admin', 'worker']}>
                  <FoodDatabasePage />
                </ProtectedRoute>
              }
            />
            <Route path="recipes" element={<RecipesPage />} />
            <Route path="healthy-food-guide" element={<RecipesPage />} />
            <Route path="nutrition-education" element={<NutritionKnowledgePage />} />
            <Route
              path="distribution"
              element={
                <ProtectedRoute allowedRoles={['admin', 'worker']}>
                  <MealDistributionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="reports"
              element={
                <ProtectedRoute allowedRoles={['admin', 'worker']}>
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage />} />

            {/* Admin-specific Routes */}
            <Route
              path="admin/centres"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminCentresPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/workers"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminUsersPage mode="workers" />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/parents"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminUsersPage mode="parents" />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/datasets"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDatasetsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/roles"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminUsersPage mode="roles" />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer />
      </BrowserRouter>
    </AuthProvider>
  );
}
