import React from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AppLayout } from './components/AppLayout.jsx';
import { BrandMark } from './components/BrandMark.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { ChatbotPage } from './pages/ChatbotPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { DiscoveryPage } from './pages/DiscoveryPage.jsx';
import { InstitutionsPage } from './pages/InstitutionsPage.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { MatchingPage } from './pages/MatchingPage.jsx';
import { OpportunitiesPage } from './pages/OpportunitiesPage.jsx';
import { ProfessorsPage } from './pages/ProfessorsPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { ResourcesPage } from './pages/ResourcesPage.jsx';

function PreviewShell({ children }) {
  const { theme } = useAuth();
  return (
    <div className={`preview-shell ${theme === 'dark' ? 'theme-dark' : ''}`}>
      <header className="preview-topbar">
        <Link to="/" className="brand-link">
          <BrandMark small />
        </Link>
        <div className="btn-group">
          <Link to="/" className="btn-secondary btn-sm">
            <ArrowLeft size={14} /> Landing page
          </Link>
          <Link to="/login" className="btn-primary btn-sm">
            Sign in
          </Link>
        </div>
      </header>
      <main className="app-content">{children}</main>
    </div>
  );
}

function App() {
  return (
    <Routes>
      {/* Public landing & authentication */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage initialMode="login" />} />
      <Route path="/register" element={<LoginPage initialMode="register" />} />

      {/* Public local preview for Smart Matching with approved temporary mock data */}
      <Route
        path="/preview/match"
        element={
          <PreviewShell>
            <MatchingPage previewMode />
          </PreviewShell>
        }
      />

      {/* Authenticated application workspace */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />

        {/* AI features */}
        <Route path="/ai/chat" element={<ChatbotPage />} />
        <Route path="/ai/match" element={<MatchingPage />} />

        {/* Ecosystem modules */}
        <Route path="/professors" element={<ProfessorsPage />} />
        <Route path="/opportunities" element={<OpportunitiesPage defaultCategory="conferences" />} />
        <Route path="/projects" element={<OpportunitiesPage defaultCategory="projects" />} />
        <Route path="/funding" element={<OpportunitiesPage defaultCategory="funding" />} />
        <Route path="/conferences" element={<OpportunitiesPage defaultCategory="conferences" />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/institutions" element={<InstitutionsPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
