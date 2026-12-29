import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Mail,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader, StateBanner } from '../components/ui.jsx';
import { getFriendlyErrorMessage } from '../services/api.js';
import { getProfessorById, listProfessors } from '../services/professorApi.js';

const TRACKS = [
  { value: '', label: 'All tracks' },
  { value: 'AI_ML', label: 'AI / ML' },
  { value: 'CSE', label: 'CSE' },
  { value: 'ECE_EE', label: 'ECE / EE' },
];

export function ProfessorsPage() {
  const [track, setTrack] = useState('');
  const [institution, setInstitution] = useState('');
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState({ track: '', institution: '', q: '' });
  const [page, setPage] = useState(1);
  const limit = 12;

  const [professors, setProfessors] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const fetchList = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await listProfessors(
        {
          track: applied.track || undefined,
          institution: applied.institution || undefined,
          q: applied.q || undefined,
          page,
          limit,
        },
        signal
      );
      setProfessors(res.data);
      setTotal(res.total);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setError(getFriendlyErrorMessage(err));
        setProfessors([]);
        setTotal(0);
      }
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    const controller = new AbortController();
    fetchList(controller.signal);
    return () => controller.abort();
  }, [fetchList]);

  useEffect(() => {
    if (!selectedId) return;
    const controller = new AbortController();
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    getProfessorById(selectedId, controller.signal)
      .then((data) => setDetail(data))
      .catch((err) => {
        if (err?.name !== 'AbortError') setDetailError(getFriendlyErrorMessage(err));
      })
      .finally(() => setDetailLoading(false));
    return () => controller.abort();
  }, [selectedId]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setApplied({
      track,
      institution: institution.trim(),
      q: q.trim(),
    });
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Faculty directory"
        title="Professors & Mentors"
        description="Search faculty members by track, institution code, name, or research area."
        badge={<Badge tone="aqua">GET /api/professors</Badge>}
        actions={
          <Link to="/ai/match" className="btn-primary">
            <Sparkles size={15} /> Smart match for me
          </Link>
        }
      />

      <form className="surface-card filter-bar" onSubmit={handleSearch}>
        <div className="form-field">
          <label htmlFor="p-track">Track</label>
          <select id="p-track" value={track} onChange={(e) => setTrack(e.target.value)}>
            {TRACKS.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="p-inst">Institution</label>
          <input
            id="p-inst"
            type="text"
            placeholder="e.g. NITT"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="p-q">Search name or area</label>
          <div className="input-wrap">
            <Search size={15} />
            <input
              id="p-q"
              type="text"
              placeholder="e.g. Computer vision"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        <button type="submit" className="btn-primary filter-bar__submit">
          <Search size={15} /> Search
        </button>
      </form>

      {error && (
        <StateBanner type="error" title="Could not load professors">
          {error}
        </StateBanner>
      )}

      {loading ? (
        <div className="surface-card loading-panel">
          <LoadingSpinner label="Loading faculty directory..." />
        </div>
      ) : professors.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No professors found"
          description="Try clearing your filters or verify that the Express backend and PostgreSQL database are populated."
        />
      ) : (
        <>
          <div className="results-meta">
            <span>Showing {professors.length} of {total} professors</span>
            <span>Page {page} of {totalPages}</span>
          </div>

          <div className="card-grid-3">
            {professors.map((prof) => (
              <article key={prof.id} className="surface-card directory-card">
                <div className="directory-card__top">
                  <Badge tone="lavender">{prof.institution_short || 'Faculty'}</Badge>
                  {prof.accepting_students === true && <Badge tone="mint">Accepting</Badge>}
                </div>
                <h3>{prof.full_name}</h3>
                <p className="directory-card__sub">
                  {[prof.designation, prof.institution].filter(Boolean).join(' · ')}
                </p>
                {prof.tracks?.length > 0 && (
                  <div className="chip-row">
                    {prof.tracks.map((t) => (
                      <Badge key={t} tone="aqua">{t}</Badge>
                    ))}
                  </div>
                )}
                {prof.research_areas?.length > 0 && (
                  <p className="directory-card__areas">
                    {prof.research_areas.slice(0, 4).join(' · ')}
                  </p>
                )}
                <div className="directory-card__foot">
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => setSelectedId(prof.id)}
                  >
                    View details
                  </button>
                  {prof.email && (
                    <a href={`mailto:${prof.email}`} className="link-inline" aria-label={`Email ${prof.full_name}`}>
                      <Mail size={14} /> Email
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={15} /> Previous
              </button>
              <span>Page {page} of {totalPages}</span>
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next <ChevronRight size={15} />
              </button>
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={detail?.full_name || 'Professor details'}
        subtitle={detail ? [detail.designation, detail.institution].filter(Boolean).join(' · ') : ''}
      >
        {detailLoading && <LoadingSpinner label="Loading professor profile..." />}
        {detailError && <StateBanner type="error">{detailError}</StateBanner>}
        {detail && (
          <div className="detail-stack">
            <div className="chip-row">
              {detail.institution_short && <Badge tone="lavender">{detail.institution_short}</Badge>}
              {detail.tracks?.map((t) => <Badge key={t} tone="aqua">{t}</Badge>)}
              {detail.accepting_students === true && <Badge tone="mint">Accepting students</Badge>}
            </div>

            {detail.department_raw && (
              <div>
                <h4>Department</h4>
                <p>{detail.department_raw}</p>
              </div>
            )}

            {detail.lab_name && (
              <div>
                <h4>Lab</h4>
                <p>{detail.lab_name}</p>
              </div>
            )}

            {detail.research_areas?.length > 0 && (
              <div>
                <h4>Research areas</h4>
                <div className="chip-row">
                  {detail.research_areas.map((area) => <Badge key={area} tone="neutral">{area}</Badge>)}
                </div>
              </div>
            )}

            <div className="detail-links">
              {detail.email && (
                <a href={`mailto:${detail.email}`} className="btn-secondary btn-sm">
                  <Mail size={14} /> {detail.email}
                </a>
              )}
              {detail.profile_url && (
                <a href={detail.profile_url} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
                  Faculty page <ExternalLink size={14} />
                </a>
              )}
              {detail.scholar_or_dblp_url && (
                <a href={detail.scholar_or_dblp_url} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
                  Scholar / DBLP <ExternalLink size={14} />
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
