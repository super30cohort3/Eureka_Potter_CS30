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

export function LandingPage() {
  const pageRef = useRef(null);
  const { isAuthenticated, theme, toggleTheme } = useAuth();
  const [cursor, setCursor] = useState({ x: -100, y: -100 });
  const [cursorVisible, setCursorVisible] = useState(false);
  const [cursorOnAction, setCursorOnAction] = useState(false);
  const [progress, setProgress] = useState(0);
  const [bulbLit, setBulbLit] = useState(false);
  const [logoRevealed, setLogoRevealed] = useState(false);
  const [faculty, setFaculty] = useState([]);
  const [facultyLoading, setFacultyLoading] = useState(true);
  const [facultyError, setFacultyError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listProfessors({ page: 1, limit: 7 }, controller.signal)
      .then((result) => setFaculty(result.data.slice(0, 7)))
      .catch((error) => { if (error?.name !== 'AbortError') setFacultyError(true); })
      .finally(() => setFacultyLoading(false));
    return () => controller.abort();
  }, []);


  useEffect(() => {
    document.body.classList.add('landing-cursor-active');
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      setProgress(Math.min(1, Math.max(0, p)));
      setBulbLit(p > 0.88);
      setLogoRevealed(p > 0.965);
    };
    const move = (e) => {
      setCursor({ x: e.clientX, y: window.scrollY + e.clientY });
      setCursorVisible(true);
      const interactive = e.target instanceof Element && e.target.closest(
        'a, button, [role="button"], input, select, textarea, summary, label'
      );
      setCursorOnAction(Boolean(interactive));
    };
    const leave = () => {
      setCursorVisible(false);
      setCursorOnAction(false);
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('mousemove', move);
    document.addEventListener('mouseleave', leave);
    update();
    return () => {
      document.body.classList.remove('landing-cursor-active');
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('mousemove', move);
      document.removeEventListener('mouseleave', leave);
    };
  }, []);

  const isFinePointer = typeof window !== 'undefined' && window.matchMedia('(pointer:fine)').matches;
  const pointer = {
    x: cursor.x * (1440 / Math.max(window.innerWidth, 1)),
    y: cursor.y * (3300 / Math.max(document.documentElement.scrollHeight, 1)),
  };

  return (
    <main ref={pageRef} className={theme === 'dark' ? 'app theme-dark' : 'app'} id="top">
      <DiscoveryTrail progress={progress} point={pointer} active={cursorVisible && isFinePointer} />
      <MagnifierCursor point={{ x: cursor.x, y: cursor.y - window.scrollY }} visible={cursorVisible && isFinePointer} onAction={cursorOnAction} />
      <LandingHeader isAuthenticated={isAuthenticated} />

      <section className="hero section-shell">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> A connected ecosystem for research</div>
          <h1>Ideas don’t grow<br /><em>in isolation.</em></h1>
          <p className="hero-sub">Discovery is the beginning.<br />Collaboration is the catalyst.</p>
          <p className="hero-body">Find the people, knowledge and opportunities that help turn your curiosity into meaningful research.</p>
          <div className="hero-actions">
            <Link className="button button-primary" to={isAuthenticated ? '/professors' : '/login'}>
              {isAuthenticated ? 'Explore EUREKA' : 'Discover EUREKA'} <ArrowUpRight size={17} />
            </Link>
            <a className="text-link" href="#idea">Follow the idea <ArrowDown size={16} /></a>
          </div>
          <div className="hero-proof"><span className="proof-spark">✳</span> For students, researchers, mentors and institutions</div>
        </div>
        <div className="hero-art" aria-label="Abstract pastel shapes representing connected ideas">
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="art-blob blob-lavender" /><div className="art-blob blob-pink" />
          <div className="art-blob blob-peach" /><div className="art-blob blob-mint" />
          <div className="art-blob blob-aqua" /><div className="art-spark spark-one">✦</div>
          <div className="art-spark spark-two">✳</div><div className="art-label">Curiosity<br />connects.</div>
          <div className="art-path-mini" />
        </div>
        <div className="hero-scroll"><span>Scroll to explore</span><span className="scroll-line" /></div>
      </section>

      <section className="intro section-shell" id="idea">
        <div className="section-kicker">01 / THE IDEA</div>
        <div className="intro-grid">
          <h2>Research is full of<br /><em>brilliant pieces.</em></h2>
          <div className="intro-text"><p>But the people, projects, resources and opportunities that could bring those pieces together are often scattered.</p><p>EUREKA brings them closer — creating a shared space where curiosity can find direction and collaboration can take shape.</p></div>
        </div>
        <div className="fragment-row" aria-hidden="true">
          {['People', 'Ideas', 'Knowledge', 'Opportunity', 'Impact'].map((x, i) => <div className={`fragment fragment-${i + 1}`} key={x}><span>{['✳', '∞', '⌘', '↗', '✦'][i]}</span><small>{x}</small></div>)}
        </div>
      </section>

      <section className="explore section-shell" id="explore">
        <div className="section-kicker">02 / WHAT COMES TOGETHER</div>
        <div className="section-heading"><h2>Everything research needs.<br /><em>Connected.</em></h2><p>From the first question to the next breakthrough, EUREKA helps you find the missing pieces.</p></div>
        <div className="feature-grid">
          {features.map(({ icon: Icon, title, text, color, tag }, i) => <article className={`feature-card card-${color}`} key={title}><div className="feature-top"><span className="feature-icon"><Icon size={27} strokeWidth={1.6} /></span><span className="feature-index">0{i + 1}</span></div><span className="feature-tag">{tag}</span><h3>{title}</h3><p>{text}</p><span className="card-arrow"><ArrowUpRight size={18} /></span></article>)}
        </div>
      </section>

      <section className="community section-shell" id="community">
        <div className="section-kicker">03 / A SHARED ECOSYSTEM</div>
        <div className="section-heading"><h2>Different journeys.<br /><em>One research community.</em></h2><p>Whether you&apos;re starting out, guiding others or building a research culture, there&apos;s a place for you here.</p></div>
        <div className="audience-grid">
          {ecosystem.map(({ icon: Icon, title, text }, i) => <article className="audience-card" key={title}><div className={`audience-icon audience-${i}`}><Icon size={25} strokeWidth={1.6} /></div><div><h3>{title}</h3><p>{text}</p></div><ArrowUpRight className="audience-arrow" size={18} /></article>)}
        </div>
      </section>

      <section className="landing-professors section-shell" id="professors">
        <div className="section-kicker">03 / PEOPLE BEHIND THE IDEAS</div>
        <div className="section-heading"><h2>Meet the minds<br /><em>moving research forward.</em></h2><p>Explore faculty members, their institutions and the questions they are working to answer.</p></div>
        {facultyLoading ? <div className="faculty-preview-state">Loading faculty preview…</div> : facultyError ? <div className="faculty-preview-state">The faculty preview is temporarily unavailable. Explore the directory after signing in.</div> : faculty.length ? (
          <div className="landing-faculty-grid">{faculty.map((prof) => <article className="landing-faculty-card" key={prof.id}>
            <span className="faculty-institution">{prof.institution_short || prof.institution || 'Research faculty'}</span><h3>{prof.full_name || 'Faculty member'}</h3>
            <p>{[prof.designation, prof.institution].filter(Boolean).join(' · ') || 'Academic researcher'}</p>
            <div className="faculty-domains">{(prof.research_areas || []).slice(0, 3).map((area) => <span key={area}>{area}</span>)}</div>
            {prof.accepting_students === true && <span className="faculty-accepting">Accepting students</span>}
          </article>)}</div>
        ) : <div className="faculty-preview-state">Faculty profiles will appear here as the directory is populated.</div>}
        <div className="faculty-preview-cta"><p>{isAuthenticated ? 'Continue exploring the full faculty directory.' : 'Sign in to explore the full directory and discover mentors aligned with your interests.'}</p>
          <Link className="button button-primary" to={isAuthenticated ? '/professors' : '/login'}>{isAuthenticated ? 'View professor directory' : 'Sign in to explore more'} <ArrowUpRight size={16}/></Link></div>
      </section>

      <section className="journey section-shell" id="how">
        <div className="section-kicker">04 / FROM CURIOSITY TO CONTRIBUTION</div>
        <div className="section-heading"><h2>Follow what<br /><em>you’re curious about.</em></h2><p>A simple journey that helps turn an interest into a meaningful next step.</p></div>
        <div className="steps-grid">
          {steps.map((s) => <article className="step-card" key={s.number}><span className="step-number">{s.number}</span><h3>{s.title}</h3><p>{s.text}</p></article>)}
        </div>
      </section>

      <section className="more section-shell">
        <div className="section-kicker">05 / THE TOOLS TO KEEP GOING</div>
        <div className="more-heading"><h2>Make room for<br /><em>what comes next.</em></h2><p>Research doesn&apos;t stop at making a connection. Keep your work moving with a connected set of resources and spaces.</p></div>
        <div className="more-grid">
          {opportunities.map(({ icon: Icon, title, text }, i) => <div className="more-item" key={title}><div className={`more-icon more-${i}`}><Icon size={22} strokeWidth={1.6} /></div><div><h3>{title}</h3><p>{text}</p></div></div>)}
        </div>
        <div className="integrity-note"><ShieldCheck size={21} /><p><strong>Built around meaningful research.</strong> We believe in credible profiles, transparent contributions and responsible research practices.</p></div>
      </section>

      <section className="finale section-shell" id="join">
        <div className="section-kicker">06 / THE MOMENT OF DISCOVERY</div>
        <div className="finale-copy"><p className="finale-overline">You followed the questions.</p><h2>And what you’ve been<br />looking for is…</h2></div>
        <DiscoveryBulb lit={bulbLit} />
        <div className={`final-brand ${logoRevealed ? 'show-brand' : ''}`}><BrandMark /></div>
        <p className="finale-tagline">Your next discovery starts here.</p>
        <Link className="button button-primary final-button" to={isAuthenticated ? '/professors' : '/register'}>
          {isAuthenticated ? 'Explore Professors' : 'Create your account'} <ArrowUpRight size={17} />
        </Link>
      </section>

      <footer className="site-footer section-shell">
        <div className="footer-top">
          <div><BrandMark small /><p>Ideas don&apos;t grow in isolation.</p></div>
          <div className="footer-links"><a href="#idea">About</a><a href="#explore">Explore</a><a href="#professors">Professors</a><Link to={isAuthenticated ? "/institutions" : "/login"}>Institutes</Link><Link to={isAuthenticated ? "/projects" : "/login"}>Opportunities</Link><Link to={isAuthenticated ? "/profile" : "/login"}>{isAuthenticated ? "My Profile" : "Sign in"}</Link></div>
          <button className="theme-toggle" onClick={toggleTheme}>{theme === 'dark' ? '☀ Light theme' : '☾ Dark theme'}</button>
        </div>
        <div className="footer-bottom"><span>© 2026 EUREKA · Research Connect</span><span>Discovery is the beginning. Collaboration is the catalyst.</span></div>
      </footer>
      <ChatbotWidget />
    </main>
  );
}
