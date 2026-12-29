import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Compass,
  FolderKanban,
  Landmark,
  MessageCircle,
  Route as RouteIcon,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { Badge, PageHeader } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { listProfessors } from '../services/professorApi.js';
import { getProfileCompletionPercent, hasRoadmapProfileData } from '../services/userApi.js';

const AI_CARDS = [
  {
    to: '/ai/chat',
    title: 'Research AI Chatbot',
    text: 'Ask questions about research topics, literature reviews, methodologies, or reaching out to mentors.',
    icon: MessageCircle,
    tone: 'lavender',
    tag: 'POST /api/ai/chat',
  },
  {
    to: '/ai/roadmap',
    title: 'Research Roadmap',
    text: 'Generate a personalized timeline with skill gaps, domains, learning resources, and milestones.',
    icon: RouteIcon,
    tone: 'mint',
    tag: 'POST /api/ai/roadmap',
  },
  {
    to: '/ai/match',
    title: 'Smart Matching',
    text: 'Discover professors ranked by how closely their research aligns with your profile and goals.',
    icon: Sparkles,
    tone: 'pink',
    tag: 'POST /api/ai/match',
  },
];

const QUICK_MODULES = [
  { to: '/discover', label: 'Research Discovery', desc: 'Explore tracks, areas & faculty', icon: Compass, tone: 'aqua' },
  { to: '/professors', label: 'Professors & Mentors', desc: 'Search verified faculty records', icon: Users, tone: 'lavender' },
  { to: '/projects', label: 'Open Projects', desc: 'Find collaborative project calls', icon: FolderKanban, tone: 'peach' },
  { to: '/funding', label: 'Funding Opportunities', desc: 'Grants, fellowships & stipends', icon: Award, tone: 'lemon' },
  { to: '/resources', label: 'Resource Repository', desc: 'Guides, datasets & toolkits', icon: BookOpen, tone: 'mint' },
  { to: '/institutions', label: 'Institutions', desc: 'Explore partner institutions', icon: Landmark, tone: 'aqua' },
  { to: '/conferences', label: 'Conferences', desc: 'Upcoming academic venues', icon: CalendarDays, tone: 'pink' },
  { to: '/profile', label: 'Research Profile', desc: 'Update skills, goals & interests', icon: User, tone: 'peach' },
];

const GOAL_LABELS = {
  publish_paper: 'Publish a paper',
  research_internship: 'Research internship',
  professor_collaboration: 'Professor collaboration',
  graduate_study: 'Graduate study',
  other: 'Custom goal',
};

export function DashboardPage() {
  const { user } = useAuth();
  const [professorTotal, setProfessorTotal] = useState(null);
  const [profStatus, setProfStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    listProfessors({ page: 1, limit: 1 }, controller.signal)
      .then((res) => {
        setProfessorTotal(res.total);
        setProfStatus('ready');
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') setProfStatus('unavailable');
      });
    return () => controller.abort();
  }, []);

  const completion = getProfileCompletionPercent(user);
  const readyForAI = hasRoadmapProfileData(user);
  const firstName = user?.name ? user.name.split(/\s+/)[0] : 'Researcher';

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Research workspace"
        title={`Welcome back, ${firstName}`}
        description="Discovery is the beginning. Collaboration is the catalyst."
        actions={
          <Link to="/profile" className="btn-secondary">
            <User size={15} /> {readyForAI ? 'Edit profile' : 'Complete profile'}
          </Link>
        }
      />

      <section className="stat-grid" aria-label="Workspace overview">
        <article className="stat-card stat-card--lavender">
          <div className="stat-card__top">
            <span>Profile completeness</span>
            <User size={17} />
          </div>
          <strong>{completion}%</strong>
          <div className="progress-bar" aria-hidden="true">
            <div className="progress-bar__fill" style={{ width: `${completion}%` }} />
          </div>
          <small>{readyForAI ? 'Ready for Roadmap & Smart Matching' : 'Add at least 1 field to unlock AI tools'}</small>
        </article>

        <article className="stat-card stat-card--aqua">
          <div className="stat-card__top">
            <span>Faculty directory</span>
            <Users size={17} />
          </div>
          <strong>{profStatus === 'ready' ? professorTotal : '—'}</strong>
          <small>
            {profStatus === 'ready'
              ? 'Professors indexed in backend'
              : profStatus === 'loading'
                ? 'Checking backend...'
                : 'Connect backend to load count'}
          </small>
        </article>

        <article className="stat-card stat-card--mint">
          <div className="stat-card__top">
            <span>Research interests</span>
            <Compass size={17} />
          </div>
          <strong>{user?.research_interests?.length || 0}</strong>
          <small>
            {user?.research_interests?.length
              ? user.research_interests.slice(0, 2).join(', ')
              : 'No interests added yet'}
          </small>
        </article>

        <article className="stat-card stat-card--peach">
          <div className="stat-card__top">
            <span>Target goal</span>
            <CheckCircle2 size={17} />
          </div>
          <strong className="stat-card__text">
            {user?.target_goal ? GOAL_LABELS[user.target_goal] || user.target_goal : 'Not set'}
          </strong>
          <small>{user?.available_time || 'Set weekly availability in profile'}</small>
        </article>
      </section>

      {!readyForAI && (
        <div className="callout-card">
          <div>
            <Badge tone="peach">Recommended next step</Badge>
            <h3>Complete your research profile to power AI features</h3>
            <p>
              Both the Research Roadmap and Smart Matching use your saved academic year, skills,
              research interests, and target goal.
            </p>
          </div>
          <Link to="/profile" className="btn-primary">
            Update profile <ArrowUpRight size={16} />
          </Link>
        </div>
      )}

      <section className="section-block">
        <div className="section-block__head">
          <h2>AI Research Tools</h2>
          <p>Connected directly to Express AI endpoints with your session token.</p>
        </div>
        <div className="ai-feature-grid">
          {AI_CARDS.map(({ to, title, text, icon: Icon, tone, tag }) => (
            <Link key={to} to={to} className={`ai-feature-card tone-${tone}`}>
              <div className="ai-feature-card__top">
                <span className="icon-bubble">
                  <Icon size={22} strokeWidth={1.7} />
                </span>
                <ArrowUpRight size={18} className="ai-feature-card__arrow" />
              </div>
              <span className="mono-tag">{tag}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="section-block">
        <div className="section-block__head">
          <h2>Explore the Ecosystem</h2>
          <p>Jump straight to any module across EUREKA.</p>
        </div>
        <div className="module-grid">
          {QUICK_MODULES.map(({ to, label, desc, icon: Icon, tone }) => (
            <Link key={to} to={to} className="module-tile">
              <span className={`module-tile__icon tone-${tone}`}>
                <Icon size={19} strokeWidth={1.7} />
              </span>
              <div className="module-tile__copy">
                <strong>{label}</strong>
                <span>{desc}</span>
              </div>
              <ArrowUpRight size={16} className="module-tile__arrow" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
