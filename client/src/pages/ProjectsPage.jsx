import React, { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, FolderKanban, Search, Users } from 'lucide-react';
import { Badge, EmptyState, Modal, PageHeader } from '../components/ui.jsx';
import { useBookmarks } from '../hooks/useBookmarks.js';

const PROJECTS = [
  {
    id: 'proj-1',
    title: 'Low-Resource Medical Report Summarization',
    track: 'AI_ML',
    status: 'Open',
    lead: 'Health AI Student Collective',
    commitment: '6–8 hrs/week',
    duration: '12 weeks',
    skills: ['Python', 'PyTorch', 'NLP'],
    summary: 'Benchmark lightweight transformer models for summarizing radiology notes in multilingual hospital settings.',
    goals: ['Assemble de-identified public benchmark subset', 'Fine-tune and evaluate 2 compact encoder-decoder models', 'Draft workshop paper'],
  },
  {
    id: 'proj-2',
    title: 'Secure Federated Learning on Edge Nodes',
    track: 'CSE',
    status: 'Open',
    lead: 'Systems & Security Reading Group',
    commitment: '8 hrs/week',
    duration: '1 semester',
    skills: ['Python', 'Distributed Systems', 'Cryptography'],
    summary: 'Measure communication overhead and gradient-leakage mitigation strategies across simulated edge devices.',
    goals: ['Build Flower/PyTorch simulation testbed', 'Compare differential privacy budgets', 'Publish reproducible Docker artifacts'],
  },
  {
    id: 'proj-3',
    title: 'Millimeter-Wave Beam Alignment Simulation',
    track: 'ECE_EE',
    status: 'Recruiting',
    lead: 'NextGen Comms Lab',
    commitment: '5–7 hrs/week',
    duration: '10 weeks',
    skills: ['MATLAB', 'Python', 'Signal Processing'],
    summary: 'Evaluate adaptive beamforming heuristics under dynamic urban blockage models using open ray-tracing data.',
    goals: ['Reproduce baseline codebook sweep', 'Implement ML-assisted predictor', 'Document latency vs. SNR trade-offs'],
  },
  {
    id: 'proj-4',
    title: 'Interpretable Traffic Forecasting Graphs',
    track: 'AI_ML',
    status: 'Open',
    lead: 'Urban Mobility Research Circle',
    commitment: '6 hrs/week',
    duration: '8 weeks',
    skills: ['PyTorch Geometric', 'Data Viz', 'SQL'],
    summary: 'Apply spatio-temporal GNNs to public traffic sensor datasets with attention explanations for city planners.',
    goals: ['Clean METR-LA and PEMS-BAY pipelines', 'Train baseline ST-GNN', 'Build interactive visualization notebook'],
  },
];

export function ProjectsPage() {
  const [track, setTrack] = useState('ALL');
  const [q, setQ] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);
  const [active, setActive] = useState(null);
  const { toggle, isSaved } = useBookmarks('eureka_saved_projects');

  const filtered = useMemo(() => {
    return PROJECTS.filter((p) => {
      if (track !== 'ALL' && p.track !== track) return false;
      if (onlySaved && !isSaved(p.id)) return false;
      if (q.trim()) {
        const term = q.trim().toLowerCase();
        return (
          p.title.toLowerCase().includes(term) ||
          p.summary.toLowerCase().includes(term) ||
          p.skills.some((s) => s.toLowerCase().includes(term))
        );
      }
      return true;
    });
  }, [track, q, onlySaved, isSaved]);

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Collaborations"
        title="Open Projects & Collaborations"
        description="Discover interdisciplinary research projects seeking contributors and co-authors."
        badge={<Badge tone="peach">Preview catalog · API pending</Badge>}
      />

      <div className="surface-card filter-bar">
        <div className="form-field">
          <label htmlFor="proj-track">Track</label>
          <select id="proj-track" value={track} onChange={(e) => setTrack(e.target.value)}>
            <option value="ALL">All tracks</option>
            <option value="AI_ML">AI / ML</option>
            <option value="CSE">CSE</option>
            <option value="ECE_EE">ECE / EE</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="proj-q">Search projects or skills</label>
          <div className="input-wrap">
            <Search size={15} />
            <input
              id="proj-q"
              type="text"
              placeholder="e.g. NLP, security, PyTorch"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        <button
          type="button"
          className={`btn-secondary filter-bar__submit ${onlySaved ? 'is-toggled' : ''}`}
          onClick={() => setOnlySaved((v) => !v)}
        >
          <Bookmark size={15} /> {onlySaved ? 'Showing saved' : 'Saved only'}
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects match your filters"
          description="Try clearing your search or toggling off Saved only."
        />
      ) : (
        <div className="card-grid-2">
          {filtered.map((proj) => {
            const saved = isSaved(proj.id);
            return (
              <article key={proj.id} className="surface-card directory-card">
                <div className="directory-card__top">
                  <div className="chip-row">
                    <Badge tone="lavender">{proj.track}</Badge>
                    <Badge tone="mint">{proj.status}</Badge>
                  </div>
                  <button
                    type="button"
                    className={`ui-icon-btn ${saved ? 'is-saved' : ''}`}
                    onClick={() => toggle(proj.id)}
                    aria-label={saved ? 'Remove bookmark' : 'Save project'}
                  >
                    {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                  </button>
                </div>
                <h3>{proj.title}</h3>
                <p className="directory-card__sub">
                  <Users size={13} /> {proj.lead} · {proj.commitment} · {proj.duration}
                </p>
                <p className="directory-card__areas">{proj.summary}</p>
                <div className="chip-row">
                  {proj.skills.map((s) => <Badge key={s} tone="neutral">{s}</Badge>)}
                </div>
                <div className="directory-card__foot">
                  <button type="button" className="btn-secondary btn-sm" onClick={() => setActive(proj)}>
                    View project brief
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.title || ''}
        subtitle={active ? `${active.lead} · ${active.commitment} · ${active.duration}` : ''}
      >
        {active && (
          <div className="detail-stack">
            <div className="chip-row">
              <Badge tone="lavender">{active.track}</Badge>
              <Badge tone="mint">{active.status}</Badge>
            </div>
            <p>{active.summary}</p>
            <div>
              <h4>Planned milestones</h4>
              <ol className="numbered-list">
                {active.goals.map((g) => <li key={g}>{g}</li>)}
              </ol>
            </div>
            <div>
              <h4>Helpful skills</h4>
              <div className="chip-row">
                {active.skills.map((s) => <Badge key={s} tone="aqua">{s}</Badge>)}
              </div>
            </div>
            <p className="field-hint">
              Direct application &amp; team messaging will connect once the Projects backend API is live.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
