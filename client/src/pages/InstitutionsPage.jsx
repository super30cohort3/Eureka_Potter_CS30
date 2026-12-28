import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Landmark, Search } from 'lucide-react';
import { Badge, EmptyState, LoadingSpinner, PageHeader, StateBanner } from '../components/ui.jsx';
import { getFriendlyErrorMessage } from '../services/api.js';
import { listProfessors } from '../services/professorApi.js';

export function InstitutionsPage() {
  const [professors, setProfessors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    listProfessors({ page: 1, limit: 100 }, controller.signal)
      .then((res) => setProfessors(res.data))
      .catch((err) => {
        if (err?.name !== 'AbortError') setError(getFriendlyErrorMessage(err));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const institutions = useMemo(() => {
    const map = new Map();
    professors.forEach((prof) => {
      const code = prof.institution_short || prof.institution || 'Other';
      const existing = map.get(code) || {
        code,
        name: prof.institution || code,
        facultyCount: 0,
        tracks: new Set(),
        areas: new Set(),
      };
      existing.facultyCount += 1;
      (prof.tracks || []).forEach((t) => existing.tracks.add(t));
      (prof.research_areas || []).slice(0, 3).forEach((a) => existing.areas.add(a));
      map.set(code, existing);
    });
    return [...map.values()]
      .map((item) => ({
        ...item,
        tracks: [...item.tracks],
        areas: [...item.areas].slice(0, 5),
      }))
      .sort((a, b) => b.facultyCount - a.facultyCount);
  }, [professors]);

  const filtered = institutions.filter((inst) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      inst.name.toLowerCase().includes(term) ||
      inst.code.toLowerCase().includes(term) ||
      inst.areas.some((a) => a.toLowerCase().includes(term))
    );
  });

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Ecosystem"
        title="Institutions"
        description="Browse academic institutions derived directly from the indexed faculty directory."
        badge={<Badge tone="aqua">Live from GET /api/professors</Badge>}
      />

      <div className="surface-card inline-search">
        <div className="input-wrap">
          <Search size={16} />
          <input
            type="text"
            placeholder="Filter institutions by name, code, or research area..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <StateBanner type="error" title="Could not load institution data">
          {error}
        </StateBanner>
      )}

      {loading ? (
        <div className="surface-card loading-panel">
          <LoadingSpinner label="Aggregating institutions from faculty records..." />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No institutions found"
          description="Connect the backend with indexed professor records to explore institutions here."
        />
      ) : (
        <div className="card-grid-3">
          {filtered.map((inst) => (
            <article key={inst.code} className="surface-card directory-card">
              <div className="directory-card__top">
                <span className="module-tile__icon tone-aqua">
                  <Landmark size={19} />
                </span>
                <Badge tone="mint">{inst.facultyCount} faculty</Badge>
              </div>
              <h3>{inst.name}</h3>
              <span className="mono-tag">{inst.code}</span>
              {inst.tracks.length > 0 && (
                <div className="chip-row">
                  {inst.tracks.map((t) => <Badge key={t} tone="lavender">{t}</Badge>)}
                </div>
              )}
              {inst.areas.length > 0 && (
                <p className="directory-card__areas">{inst.areas.join(' · ')}</p>
              )}
              <Link to="/professors" className="link-inline">
                Browse faculty <ArrowUpRight size={14} />
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
