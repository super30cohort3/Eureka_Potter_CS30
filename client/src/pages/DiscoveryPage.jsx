import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Compass, ExternalLink, Search, Sparkles } from 'lucide-react';
import { Badge, EmptyState, LoadingSpinner, PageHeader, StateBanner } from '../components/ui.jsx';
import { getFriendlyErrorMessage } from '../services/api.js';
import { listProfessors } from '../services/professorApi.js';

const TRACK_CARDS = [
  { id: 'AI_ML', title: 'Artificial Intelligence & ML', desc: 'Vision, NLP, reinforcement learning, foundation models', tone: 'lavender' },
  { id: 'CSE', title: 'Computer Science & Systems', desc: 'Security, distributed systems, compilers, HCI, theory', tone: 'aqua' },
  { id: 'ECE_EE', title: 'Electronics & Electrical', desc: 'VLSI, signal processing, communications, robotics', tone: 'peach' },
];

const TOPIC_PROMPTS = [
  'Computer vision',
  'Natural language processing',
  'Cybersecurity',
  'Robotics',
  'Wireless communication',
  'Distributed systems',
  'Biomedical imaging',
  'Quantum computing',
];

export function DiscoveryPage() {
  const [selectedTrack, setSelectedTrack] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  const runSearch = async ({ track = selectedTrack, q = query } = {}, signal) => {
    setLoading(true);
    setError('');
    setHasSearched(true);
    try {
      const res = await listProfessors({
        track: track || undefined,
        q: q.trim() || undefined,
        page: 1,
        limit: 9,
      }, signal);
      setResults(res.data);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setError(getFriendlyErrorMessage(err));
        setResults([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    runSearch({ track: '', q: '' }, controller.signal);
    return () => controller.abort();
  }, []);

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Explore"
        title="Research Discovery"
        description="Explore research tracks, trending areas, and faculty members across the connected ecosystem."
        actions={
          <Link to="/ai/chat" className="btn-primary">
            <Sparkles size={15} /> Explore with AI
          </Link>
        }
      />

      <section className="card-grid-3">
        {TRACK_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            className={`track-card tone-${card.tone} ${selectedTrack === card.id ? 'is-selected' : ''}`}
            onClick={() => {
              const next = selectedTrack === card.id ? '' : card.id;
              setSelectedTrack(next);
              runSearch({ track: next, q: query });
            }}
          >
            <div className="track-card__top">
              <Badge tone="neutral">{card.id}</Badge>
              <ArrowUpRight size={17} />
            </div>
            <h3>{card.title}</h3>
            <p>{card.desc}</p>
          </button>
        ))}
      </section>

      <section className="surface-card">
        <form
          className="discovery-search"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch({ track: selectedTrack, q: query });
          }}
        >
          <div className="input-wrap input-wrap--lg">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search research areas, topics, or professor names..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary">Discover</button>
        </form>

        <div className="topic-cloud">
          {TOPIC_PROMPTS.map((topic) => (
            <button
              key={topic}
              type="button"
              className={`topic-pill ${query === topic ? 'is-active' : ''}`}
              onClick={() => {
                setQuery(topic);
                runSearch({ track: selectedTrack, q: topic });
              }}
            >
              {topic}
            </button>
          ))}
        </div>
      </section>

      {error && <StateBanner type="error">{error}</StateBanner>}

      {loading ? (
        <div className="surface-card loading-panel">
          <LoadingSpinner label="Searching research records..." />
        </div>
      ) : hasSearched && results.length === 0 && !error ? (
        <EmptyState
          icon={Compass}
          title="No matching research profiles yet"
          description="Try a different keyword or track, or ask the Research AI Chatbot to explore new directions."
          action={
            <Link to="/ai/chat" className="btn-primary">
              Ask Research AI
            </Link>
          }
        />
      ) : (
        <section className="section-block">
          <div className="section-block__head">
            <h2>Discovered Faculty &amp; Labs</h2>
            <Link to="/professors" className="link-inline">
              Open full directory <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="card-grid-3">
            {results.map((prof) => (
              <article key={prof.id} className="surface-card directory-card">
                <div className="directory-card__top">
                  <Badge tone="lavender">{prof.institution_short || 'Faculty'}</Badge>
                  {prof.tracks?.slice(0, 1).map((t) => <Badge key={t} tone="aqua">{t}</Badge>)}
                </div>
                <h3>{prof.full_name}</h3>
                <p className="directory-card__sub">{prof.institution}</p>
                {prof.research_areas?.length > 0 && (
                  <p className="directory-card__areas">{prof.research_areas.slice(0, 4).join(' · ')}</p>
                )}
                {prof.profile_url && (
                  <a href={prof.profile_url} target="_blank" rel="noreferrer" className="link-inline">
                    View profile <ExternalLink size={14} />
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
