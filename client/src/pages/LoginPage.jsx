import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Eye, EyeOff, Lock, Mail, Sparkles, User } from 'lucide-react';
import { BrandMark } from '../components/BrandMark.jsx';
import { LoadingSpinner, StateBanner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getFriendlyErrorMessage } from '../services/api.js';

const ROLES = [
  { value: 'student', label: 'Student', hint: 'Explore mentors, roadmaps & internships' },
  { value: 'researcher', label: 'Researcher', hint: 'Find collaborators, papers & funding' },
  { value: 'professor', label: 'Professor', hint: 'Connect with students & faculty' },
];

export function LoginPage({ initialMode = 'login' }) {
  const { login, register, theme } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const redirectTo = location.state?.from || '/dashboard';

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register({ name: name.trim(), email: trimmedEmail, password, role });
      } else {
        await login({ email: trimmedEmail, password });
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`auth-page ${theme === 'dark' ? 'theme-dark' : ''}`}>
      <div className="auth-visual" aria-hidden="true">
        <div className="auth-blob auth-blob--lavender" />
        <div className="auth-blob auth-blob--pink" />
        <div className="auth-blob auth-blob--peach" />
        <div className="auth-blob auth-blob--mint" />
        <div className="auth-blob auth-blob--aqua" />

        <div className="auth-visual__content">
          <Link to="/" className="brand-link auth-brand-link">
            <BrandMark />
          </Link>
          <div className="auth-quote">
            <span className="auth-kicker"><Sparkles size={14} /> Research Connect</span>
            <h1>Ideas don&apos;t grow<br /><em>in isolation.</em></h1>
            <p>Discovery is the beginning. Collaboration is the catalyst.</p>
          </div>
          <div className="auth-highlights">
            <div>
              <strong>AI Research Chatbot</strong>
              <span>Refine questions and plan next steps</span>
            </div>
            <div>
              <strong>Personalized Roadmap</strong>
              <span>Structured milestones from your profile</span>
            </div>
            <div>
              <strong>Smart Faculty Matching</strong>
              <span>Ranked professor recommendations</span>
            </div>
          </div>
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-panel__top">
          <Link to="/" className="auth-back">
            <ArrowLeft size={15} /> Back to landing page
          </Link>
        </div>

        <div className="auth-card">
          <div className="auth-card__mobile-brand">
            <BrandMark small />
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'is-active' : ''}
              onClick={() => switchMode('login')}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={mode === 'register' ? 'is-active' : ''}
              onClick={() => switchMode('register')}
            >
              Create account
            </button>
          </div>

          <h2>{mode === 'login' ? 'Welcome back' : 'Join the ecosystem'}</h2>
          <p className="auth-subtitle">
            {mode === 'login'
              ? 'Sign in to access your research workspace, roadmap, and mentor matches.'
              : 'Create your EUREKA account to start discovering research and collaborators.'}
          </p>

          {error && (
            <StateBanner type="error" onDismiss={() => setError('')}>
              {error}
            </StateBanner>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {mode === 'register' && (
              <div className="form-field">
                <label htmlFor="auth-name">Full name</label>
                <div className="input-wrap">
                  <User size={16} />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Asha Verma"
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="auth-email">Email address</label>
              <div className="input-wrap">
                <Mail size={16} />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@institution.edu"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="auth-password">Password</label>
              <div className="input-wrap">
                <Lock size={16} />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-eye"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="form-field">
                <label>I am joining as a</label>
                <div className="role-grid">
                  {ROLES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      className={`role-option ${role === item.value ? 'is-selected' : ''}`}
                      onClick={() => setRole(item.value)}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button type="submit" className="btn-primary btn-block" disabled={submitting}>
              {submitting ? (
                <LoadingSpinner inline label={mode === 'login' ? 'Signing in...' : 'Creating account...'} />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
                  <ArrowUpRight size={17} />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            {mode === 'login' ? (
              <>
                New to EUREKA?{' '}
                <button type="button" onClick={() => switchMode('register')}>
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button type="button" onClick={() => switchMode('login')}>
                  Sign in instead
                </button>
              </>
            )}
          </p>

          <p className="auth-switch">
            Backend offline?{' '}
            <Link to="/preview/match" className="link-inline">
              Preview Smart Matching (mock data)
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
