import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import DocsPage from './pages/DocsPage';

// ── Protected Route: redirects to /login if not authenticated ─────────────────
export const PrivateRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading…</div>;
  return user ? children : <Navigate to="/login" replace />;
};

// ── Public Route: redirects to /dashboard if already authenticated ────────────
export const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading…</div>;
  return !user ? children : <Navigate to="/dashboard" replace />;
};

// ── Shared App Content (allows testing with MemoryRouter) ─────────────────────
export const AppContent = () => (
  <ThemeProvider>
    <AuthProvider>
      <Navbar />
      <Routes>
        {/* Redirect root to login */}
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Documentation (accessible to everyone) */}
        <Route path="/docs" element={<DocsPage />} />

        {/* Public-only pages */}
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
        <Route path="/reset-password/:token" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />

        {/* Protected pages */}
        <Route path="/dashboard" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />

        {/* 404 */}
        <Route path="*" element={
          <div className="auth-page">
            <div className="auth-card">
              <h1>404</h1>
              <p>Page not found.</p>
            </div>
          </div>
        } />
      </Routes>
    </AuthProvider>
  </ThemeProvider>
);

// ── App ───────────────────────────────────────────────────────────────────────
function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
