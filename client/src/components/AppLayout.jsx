import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BookOpen, Building2, LogOut, Menu, Moon, Sparkles, Sun, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandMark } from './BrandMark.jsx';
import { ChatbotWidget } from './ChatbotWidget.jsx';

const NAV_ITEMS = [
  { to: '/professors', label: 'Professors', icon: Users },
  { to: '/institutions', label: 'Institutions', icon: Building2 },
  { to: '/projects', label: 'Opportunities', icon: BookOpen },
];

export function AppLayout() {
  const { user, logout, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const initials = (user?.name || user?.email || 'EU').split(/\\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('');

  const handleLogout = () => { logout(); navigate('/login'); };
  return (
    <div className={`app-shell app-shell--topnav ${theme === 'dark' ? 'theme-dark' : ''}`}>
      <header className="workspace-header">
        <NavLink to="/" className="workspace-brand workspace-brand-group"><BrandMark small /><span className="brand-divider" aria-hidden="true"/><img className="codesuper30-logo" src="/codesuper30-header.png" alt="CodeSuper30" /></NavLink>
        <button type="button" className="ui-icon-btn workspace-menu-toggle" onClick={() => setMenuOpen((v) => !v)} aria-label="Toggle navigation">
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
        <nav className={`workspace-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Primary navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setMenuOpen(false)} className={({ isActive }) => `workspace-nav__link ${isActive ? 'is-active' : ''}`}>
              <Icon size={16} /><span>{label}</span>
            </NavLink>
          ))}
          <NavLink to="/dashboard" onClick={() => setMenuOpen(false)} className={({ isActive }) => `workspace-nav__link workspace-dashboard-link ${isActive ? 'is-active' : ''}`}>Dashboard</NavLink>
        </nav>
        <div className="workspace-actions">
          <button
            type="button"
            className={`workspace-ask-ai ${chatOpen ? 'is-active' : ''}`}
            onClick={() => {
              setChatOpen((v) => !v);
              setAccountOpen(false);
            }}
            aria-label={chatOpen ? 'Close Ask AI assistant' : 'Open Ask AI assistant'}
            title="Ask AI"
          >
            <Sparkles size={14} />
            <span>Ask AI</span>
          </button>
          <button type="button" className="workspace-avatar" onClick={() => setAccountOpen((v) => !v)} aria-label="Account menu">{initials}</button>
          {accountOpen && <div className="workspace-account-menu">
            <span>{user?.name || user?.email || 'Researcher'}</span>
            <button type="button" onClick={() => { toggleTheme(); setAccountOpen(false); }}>{theme === 'dark' ? <Sun size={15}/> : <Moon size={15}/>} {theme === 'dark' ? 'Light theme' : 'Dark theme'}</button>
            <button type="button" onClick={handleLogout}><LogOut size={15}/> Log out</button>
          </div>}
        </div>
      </header>
      <main className="app-content workspace-content"><Outlet /></main>
      <ChatbotWidget open={chatOpen} onOpenChange={setChatOpen} />
    </div>
  );
}
