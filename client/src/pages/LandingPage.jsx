import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown, ArrowUpRight, Search, Users, FlaskConical, BookOpen,
  Network, Lightbulb, CalendarDays, Award,
  Landmark, FolderKanban, GraduationCap,
  Menu, X, ShieldCheck
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ChatbotWidget } from '../components/ChatbotWidget.jsx';
import { listProfessors } from '../services/professorApi.js';

const features = [
  { icon: Search, title: 'Discover research', text: 'Explore research interests, publications and projects beyond the boundaries of your own institution.', color: 'lavender', tag: 'Explore' },
  { icon: Users, title: 'Find your people', text: 'Discover professors, mentors and fellow researchers whose interests complement yours.', color: 'pink', tag: 'Connect' },
  { icon: Network, title: 'Build collaborations', text: 'Turn shared interests into meaningful research partnerships and interdisciplinary projects.', color: 'aqua', tag: 'Collaborate' },
  { icon: FlaskConical, title: 'Move ideas forward', text: 'Find opportunities, resources and the support that help research progress.', color: 'peach', tag: 'Create' },
];

const ecosystem = [
  { icon: GraduationCap, title: 'For students', text: 'Find research pathways, mentors, projects and opportunities to take your first steps.' },
  { icon: FlaskConical, title: 'For researchers', text: 'Showcase your work, discover collaborators and connect with people working on related questions.' },
  { icon: Users, title: 'For professors', text: 'Share research interests, discover emerging talent and connect with potential mentees and collaborators.' },
  { icon: Landmark, title: 'For institutions', text: 'Bring your research community, initiatives and opportunities into a connected ecosystem.' },
];

const steps = [
  { number: '01', title: 'Create your research identity', text: 'Build a profile around your interests, skills, publications and ongoing work.' },
  { number: '02', title: 'Explore beyond your circle', text: 'Find people, research, projects and opportunities that align with your interests.' },
  { number: '03', title: 'Connect with intention', text: 'Reach out to mentors, researchers and collaborators with a shared purpose.' },
  { number: '04', title: 'Make the idea happen', text: 'Work together, track progress and turn curiosity into contribution.' },
];

const opportunities = [
  { icon: CalendarDays, title: 'Research opportunities', text: 'Find calls, programmes, internships and experiences to pursue.' },
  { icon: Award, title: 'Funding & recognition', text: 'Explore funding pathways and make contributions visible.' },
  { icon: BookOpen, title: 'Research resources', text: 'Keep useful papers, tools and knowledge close to your work.' },
  { icon: FolderKanban, title: 'Collaborative workspace', text: 'Bring project updates, notes, files and conversations together.' },
];

function MagnifierCursor({ point, visible, onAction }) {
  return (
    <div
      className={`magnifier-cursor ${visible ? 'is-visible' : ''} ${onAction ? 'is-bulb-cursor' : ''}`}
      style={{ transform: `translate3d(${point.x}px, ${point.y}px, 0)` }}
      aria-hidden="true"
    >
      <Search className="cursor-glass" size={42} strokeWidth={1.45} />
      <Lightbulb className="cursor-bulb" size={39} strokeWidth={1.65} />
    </div>
  );
}

function DiscoveryTrail({ progress, point, active }) {
  return (
    <svg className="discovery-trail" viewBox="0 0 1440 3300" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <radialGradient id="revealGradient">
          <stop offset="0%" stopColor="white" stopOpacity="1" />
          <stop offset="48%" stopColor="white" stopOpacity=".92" />
          <stop offset="100%" stopColor="black" stopOpacity="0" />
        </radialGradient>
        <mask id="trailReveal">
          <rect width="1440" height="3300" fill="black" />
          {active && <circle cx={point.x} cy={point.y} r="190" fill="url(#revealGradient)" />}
        </mask>
      </defs>
      <path
        d="M 1190 100 C 1080 180 1260 250 1110 360 S 930 470 1080 590 S 1280 720 1100 850 S 850 980 1010 1110 S 1280 1240 1080 1370 S 830 1500 1010 1630 S 1240 1760 1030 1890 S 820 2020 1010 2150 S 1240 2280 1050 2410 S 850 2540 1010 2670 S 1190 2800 1000 2910 S 820 2990 720 3035"
        fill="none"
        stroke="#E78A91"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray="1"
        strokeDashoffset={1 - progress}
        pathLength="1"
        mask="url(#trailReveal)"
        opacity=".96"
      />
    </svg>
  );
}

function DiscoveryBulb({ lit }) {
  return (
    <div className={`discovery-bulb ${lit ? 'is-lit' : ''}`}>
      <svg viewBox="0 0 220 250" role="img" aria-label="A glowing pastel lightbulb with a heart-shaped filament">
        <defs>
          <linearGradient id="bulbFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#D8C8FF" /><stop offset=".35" stopColor="#FFB3BA" />
            <stop offset=".7" stopColor="#FFD6A5" /><stop offset="1" stopColor="#C8F7DC" />
          </linearGradient>
          <filter id="bulbGlow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="12" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <path className="bulb-rays" d="M110 4V-12 M32 38L18 25 M188 38L202 25 M14 105H-4 M206 105H224 M43 184L29 198 M177 184L191 198" />
        <path className="bulb-glass" d="M110 25C58 25 24 63 24 111c0 34 17 54 38 76 9 10 13 18 14 29h68c1-11 5-19 14-29 21-22 38-42 38-76 0-48-34-86-86-86Z" fill="url(#bulbFill)" />
        <path className="bulb-outline" d="M110 25C58 25 24 63 24 111c0 34 17 54 38 76 9 10 13 18 14 29h68c1-11 5-19 14-29 21-22 38-42 38-76 0-48-34-86-86-86Z" />
        <path className="bulb-heart" d="M110 166C96 153 69 135 69 111c0-18 22-26 41-7 19-19 41-11 41 7 0 24-27 42-41 55Z" />
        <path className="bulb-base" d="M76 216h68M80 229h60M91 242h38" />
      </svg>
      <div className="bulb-caption">{lit ? 'You found it.' : 'Keep following your curiosity.'}</div>
    </div>
  );
}

function LandingHeader({ isAuthenticated }) {
  const [open, setOpen] = useState(false);
  const links = [['Professors', '#professors'], ['Institutes', '/institutions'], ['Opportunities', '/projects'], ['About EUREKA', '#idea']];
  return (
    <header className="site-header">
      <Link to="/" className="brand-link" aria-label="EUREKA home"><BrandMark small /></Link>
      <nav className={open ? 'nav-open' : ''} aria-label="Main navigation">
        {links.map(([label, href]) => href.startsWith('#')
          ? <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>
          : <Link key={href} to={isAuthenticated ? href : '/login'} onClick={() => setOpen(false)}>{label}</Link>)}
        <Link className="nav-login" to={isAuthenticated ? '/profile' : '/login'} onClick={() => setOpen(false)}>{isAuthenticated ? 'My Profile' : 'Sign in'}</Link>
        <Link className="nav-cta" to={isAuthenticated ? '/professors' : '/register'} onClick={() => setOpen(false)}>
          {isAuthenticated ? 'Explore EUREKA' : 'Join the ecosystem'} <ArrowUpRight size={15} />
        </Link>
      </nav>
      <button className="menu-toggle" onClick={() => setOpen((v) => !v)} aria-label="Toggle navigation">{open ? <X /> : <Menu />}</button>
    </header>
  );
}
      <section className="landing-professors section-shell" id="professors">
        <div className="section-kicker">03 / PEOPLE BEHIND THE IDEAS</div>
        <div className="section-heading">
          <h2>Meet the minds<br /><em>moving research forward.</em></h2>
          <p>Explore faculty members, their institutions and the questions they are working to answer.</p>
        </div>
        {facultyLoading ? <div className="faculty-preview-state">Loading faculty preview…</div> : facultyError ? <div className="faculty-preview-state">The faculty preview is temporarily unavailable. Explore the directory after signing in.</div> : faculty.length ? (
          <div className="landing-faculty-grid">
            {faculty.map((prof) => <article className="landing-faculty-card" key={prof.id}>
              <span className="faculty-institution">{prof.institution_short || prof.institution || 'Research faculty'}</span>
              <h3>{prof.full_name || 'Faculty member'}</h3>
              <p>{[prof.designation, prof.institution].filter(Boolean).join(' · ') || 'Academic researcher'}</p>
              <div className="faculty-domains">{(prof.research_areas || []).slice(0, 3).map((area) => <span key={area}>{area}</span>)}</div>
              {prof.accepting_students === true && <span className="faculty-accepting">Accepting students</span>}
            </article>)}
          </div>
        ) : <div className="faculty-preview-state">Faculty profiles will appear here as the directory is populated.</div>}
        <div className="faculty-preview-cta">
          <p>{isAuthenticated ? 'Continue exploring the full faculty directory.' : 'Sign in to explore the full directory and discover mentors aligned with your interests.'}</p>
          <Link className="button button-primary" to={isAuthenticated ? '/professors' : '/login'}>{isAuthenticated ? 'View professor directory' : 'Sign in to explore more'} <ArrowUpRight size={16}/></Link>
        </div>
      </section>


