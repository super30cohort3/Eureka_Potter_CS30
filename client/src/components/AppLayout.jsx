import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CalendarDays,
  Compass,
  FolderKanban,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Route as RouteIcon,
  Sparkles,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandMark } from './BrandMark.jsx';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/discover', label: 'Research Discovery', icon: Compass },
      { to: '/profile', label: 'Profile', icon: User },
    ],
  },
  {
    label: 'AI Intelligence',
    items: [
      { to: '/ai/chat', label: 'Research AI Chatbot', icon: MessageCircle, accent: 'lavender' },
      { to: '/ai/roadmap', label: 'Research Roadmap', icon: RouteIcon, accent: 'mint' },
      { to: '/ai/match', label: 'Smart Matching', icon: Sparkles, accent: 'pink' },
    ],
  },
  {
    label: 'Ecosystem',
    items: [
      { to: '/professors', label: 'Professors & Mentors', icon: Users },
      { to: '/projects', label: 'Open Projects', icon: FolderKanban },
      { to: '/funding', label: 'Funding Opportunities', icon: Award },
      { to: '/resources', label: 'Resource Repository', icon: BookOpen },
      { to: '/institutions', label: 'Institutions', icon: Landmark },
      { to: '/conferences', label: 'Conferences', icon: CalendarDays },
    ],
  },
];

export function AppLayout() {
  const { user, logout, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = (user?.name || user?.email || 'EU')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className={`app-shell ${theme === 'dark' ? 'theme-dark' : ''}`}>
      <div
        className={`app-shell__scrim ${sidebarOpen ? 'is-open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <div className="app-sidebar__head">
          <NavLink to="/" className="brand-link" onClick={() => setSidebarOpen(false)}>
            <BrandMark small />
          </NavLink>
          <button
            type="button"
            className="ui-icon-btn sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="app-nav" aria-label="Primary navigation">
          {NAV_GROUPS.map((group) => (
            <div className="app-nav__group" key={group.label}>
              <span className="app-nav__label">{group.label}</span>
              {group.items.map(({ to, label, icon: Icon, accent }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `app-nav__link ${isActive ? 'is-active' : ''} ${accent ? `is-accent-${accent}` : ''}`
                  }
                >
                  <Icon size={17} strokeWidth={1.75} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="app-sidebar__foot">
          <div className="sidebar-user">
            <div className="sidebar-user__avatar" aria-hidden="true">{initials}</div>
            <div className="sidebar-user__meta">
              <strong>{user?.name || 'Researcher'}</strong>
              <span>{user?.role || 'member'}</span>
            </div>
          </div>
          <div className="sidebar-actions">
            <button
              type="button"
              className="sidebar-action-btn"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button type="button" className="sidebar-action-btn" onClick={handleLogout}>
              <LogOut size={15} />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <button
            type="button"
            className="ui-icon-btn menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>
          <span className="app-topbar__tagline">Ideas don&apos;t grow in isolation.</span>
          <div className="app-topbar__right">
            <NavLink to="/ai/chat" className="topbar-pill">
              <MessageCircle size={14} /> Ask AI
            </NavLink>
            <NavLink to="/profile" className="topbar-avatar" title="View profile">
              {initials}
            </NavLink>
          </div>
        </header>

        <main className="app-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
