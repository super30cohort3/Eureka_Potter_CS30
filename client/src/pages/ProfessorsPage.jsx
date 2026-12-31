import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ExternalLink,
  FlaskConical,
  Mail,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader, StateBanner } from '../components/ui.jsx';
import { getFriendlyErrorMessage } from '../services/api.js';
import {
  loadProfessorDetail,
  loadProfessorsDirectory,
} from '../services/professorDirectoryService.js';

const TRACKS = [
  { value: '', label: 'All tracks' },
  { value: 'AI_ML', label: 'AI / ML' },
  { value: 'CSE', label: 'CSE' },
  { value: 'ECE_EE', label: 'ECE / EE' },
];

function SortIcon({ active, dir }) {
  if (!active) return <ArrowUpDown size={13} className="sort-icon" />;
  return dir === 'asc' ? (
    <ArrowUp size={13} className="sort-icon is-active" />
  ) : (
    <ArrowDown size={13} className="sort-icon is-active" />
  );
}

export function ProfessorsPage({ embedded = false }) {
  const [dataMode, setDataMode] = useState('live');
  const [track, setTrack] = useState('');
  const [institution, setInstitution] = useState('');
  const [area, setArea] = useState('');
  const [q, setQ] = useState('');
  const [sortBy, setSortBy] = useState('full_name');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const [professors, setProfessors] = useState([]);
  const [total, setTotal] = useState(0);
  const [source, setSource] = useState('live');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const limit = 50;

  const fetchList = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const res = await loadProfessorsDirectory(
          {
            track: track || undefined,
            institution: institution.trim() || undefined,
            area: area.trim() || undefined,
            q: q.trim() || undefined,
            page,
            limit,
          },
          { mode: dataMode, signal }
        );
        setProfessors(res.data);
        setTotal(res.total);
        setSource(res.source);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setError(getFriendlyErrorMessage(err));
          setProfessors([]);
          setTotal(0);
          setSource(dataMode);
        }
      } finally {
        setLoading(false);
      }
    },
    [track, institution, area, q, page, dataMode]
  );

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
    loadProfessorDetail(selectedId, { mode: source, signal: controller.signal })
      .then(setDetail)
      .catch((err) => {
        if (err?.name !== 'AbortError') setDetailError(getFriendlyErrorMessage(err));
      })
      .finally(() => setDetailLoading(false));
    return () => controller.abort();
  }, [selectedId, source]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
  };

  const handleResetFilters = () => {
    setTrack('');
    setInstitution('');
    setArea('');
    setQ('');
    setSortBy('full_name');
    setSortDir('asc');
    setPage(1);
  };

  const hasActiveFilters = Boolean(track || institution.trim() || area.trim() || q.trim());

  const institutionOptions = useMemo(() => {
    const set = new Set();
    professors.forEach((p) => {
      if (p.institution_short) set.add(p.institution_short);
    });
    return [...set].sort();
  }, [professors]);

  const sorted = useMemo(() => {
    const factor = sortDir === 'asc' ? 1 : -1;
    return [...professors].sort((a, b) => {
      if (sortBy === 'accepting') {
        const av = a.accepting_students === true ? 2 : a.accepting_students === false ? 0 : 1;
        const bv = b.accepting_students === true ? 2 : b.accepting_students === false ? 0 : 1;
        return (bv - av) * factor;
      }
      if (sortBy === 'tracks') {
        return ((a.tracks || []).join(', ')).localeCompare((b.tracks || []).join(', ')) * factor;
      }
      const av = String(a[sortBy] || '');
      const bv = String(b[sortBy] || '');
      return av.localeCompare(bv) * factor;
    });
  }, [professors, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="page-stack">
      {!embedded && (
        <PageHeader
          kicker="Research ecosystem"
          title="Professor Directory"
          description="Structured, sortable faculty table to discover, compare, and inspect professors across institutions."
          badge={
            source === 'mock' ? (
              <Badge tone="peach">Temporary mock data</Badge>
            ) : (
              <Badge tone="aqua">Live · GET /api/professors</Badge>
            )
          }
          actions={
            <div className="btn-group">
              <button
                type="button"
                className={dataMode === 'mock' ? 'btn-secondary is-toggled' : 'btn-secondary'}
                onClick={() => {
                  setPage(1);
                  setDataMode((m) => (m === 'live' ? 'mock' : 'live'));
                }}
              >
                {dataMode === 'live' ? 'Use mock preview' : 'Try live API'}
              </button>
              <Link to="/ai/match" className="btn-primary">
                <Sparkles size={15} /> Smart Matching
              </Link>
            </div>
          }
        />
      )}

      {embedded && (
        <div className="embedded-directory-heading">
          <div>
            <span className="section-kicker">THE FACULTY DIRECTORY</span>
            <h2>Find your research mentor.</h2>
            <p>Search the same live faculty directory used across EUREKA.</p>
          </div>
        </div>
      )}

      {!embedded && dataMode === 'mock' && (
        <StateBanner
          type="info"
          title="Viewing temporary mock professor records (not live database data)"
          action={
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => {
                setPage(1);
                setDataMode('live');
              }}
            >
              Switch to live API
            </button>
          }
        >
          Using placeholder records from <code>src/mocks/professorsMocks.js</code> for local UI
          testing while the backend is disconnected.
        </StateBanner>
      )}

      <div className="surface-card excel-toolbar">
        <div className="form-field">
          <label htmlFor="dir-search">Search faculty / keyword</label>
          <div className="input-wrap">
            <Search size={15} />
            <input
              id="dir-search"
              type="text"
              value={q}
              onChange={(e) => {
                setPage(1);
                setQ(e.target.value);
              }}
              placeholder="Name, lab, or topic..."
            />
          </div>
        </div>

        <div className="form-field">
          <label htmlFor="dir-inst">Institution</label>
          <input
            id="dir-inst"
            type="text"
            list="dir-inst-options"
            value={institution}
            onChange={(e) => {
              setPage(1);
              setInstitution(e.target.value);
            }}
            placeholder="All (e.g. NITT, IISc)"
          />
          <datalist id="dir-inst-options">
            {institutionOptions.map((code) => (
              <option key={code} value={code} />
            ))}
          </datalist>
        </div>

        <div className="form-field">
          <label htmlFor="dir-area">Research area</label>
          <input
            id="dir-area"
            type="text"
            value={area}
            onChange={(e) => {
              setPage(1);
              setArea(e.target.value);
            }}
            placeholder="e.g. Vision, NLP, Security"
          />
        </div>

        <div className="form-field form-field--narrow-md">
          <label htmlFor="dir-track">Track</label>
          <select
            id="dir-track"
            value={track}
            onChange={(e) => {
              setPage(1);
              setTrack(e.target.value);
            }}
          >
            {TRACKS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="btn-secondary filter-bar__submit"
          onClick={handleResetFilters}
          disabled={!hasActiveFilters && sortBy === 'full_name' && sortDir === 'asc'}
        >
          <RotateCcw size={14} /> Reset
        </button>
      </div>

      {error && (
        <StateBanner
          type="error"
          title="Could not load live professors"
          action={
            !embedded && dataMode === 'live' ? (
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => {
                  setPage(1);
                  setDataMode('mock');
                }}
              >
                Preview with mock data
              </button>
            ) : null
          }
        >
          {error}
        </StateBanner>
      )}

      {loading ? (
        <div className="surface-card loading-panel">
          <LoadingSpinner label="Loading professor directory..." />
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No professors match your filters"
          description="Try resetting your filters or searching with a broader term."
          action={
            hasActiveFilters ? (
              <button type="button" className="btn-primary" onClick={handleResetFilters}>
                <RotateCcw size={15} /> Reset filters
              </button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="results-meta">
            <span>
              Showing <strong>{sorted.length}</strong> of <strong>{total}</strong> faculty records
              {source === 'mock' ? ' (mock preview)' : ''}
            </span>
            <span>
              Page {page} of {totalPages} · Click column headers to sort
            </span>
          </div>

          <div className="surface-card excel-table-wrap">
            <table className="excel-table">
              <thead>
                <tr>
                  <th className="col-index">#</th>
                  <th>
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() => handleSort('full_name')}
                    >
                      Professor <SortIcon active={sortBy === 'full_name'} dir={sortDir} />
                    </button>
                  </th>
                  <th>
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() => handleSort('institution')}
                    >
                      Institution <SortIcon active={sortBy === 'institution'} dir={sortDir} />
                    </button>
                  </th>
                  <th>
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() => handleSort('designation')}
                    >
                      Designation <SortIcon active={sortBy === 'designation'} dir={sortDir} />
                    </button>
                  </th>
                  <th>Research Areas</th>
                  <th>
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() => handleSort('tracks')}
                    >
                      Tracks <SortIcon active={sortBy === 'tracks'} dir={sortDir} />
                    </button>
                  </th>
                  <th>
                    <button
                      type="button"
                      className="th-sort-btn"
                      onClick={() => handleSort('accepting')}
                    >
                      Status <SortIcon active={sortBy === 'accepting'} dir={sortDir} />
                    </button>
                  </th>
                  <th className="col-action">Action</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((prof, idx) => (
                  <tr key={prof.id}>
                    <td className="col-index">{(page - 1) * limit + idx + 1}</td>
                    <td className="col-primary">
                      <button
                        type="button"
                        className="directory-name"
                        onClick={() => setSelectedId(prof.id)}
                      >
                        {prof.full_name || 'Faculty member'}
                      </button>
                      {prof.lab_name && <small className="cell-sub">{prof.lab_name}</small>}
                    </td>
                    <td>
                      <div className="cell-stack">
                        <span className="cell-main">{prof.institution_short || '—'}</span>
                        <small className="cell-sub">{prof.institution || ''}</small>
                      </div>
                    </td>
                    <td>{prof.designation || prof.department_raw || '—'}</td>
                    <td>
                      {prof.research_areas?.length > 0 ? (
                        <div className="directory-domain-list">
                          {prof.research_areas.slice(0, 3).map((a) => (
                            <span key={a}>{a}</span>
                          ))}
                          {prof.research_areas.length > 3 && (
                            <span className="domain-more">+{prof.research_areas.length - 3}</span>
                          )}
                        </div>
                      ) : (
                        <span className="muted-cell">Not listed</span>
                      )}
                    </td>
                    <td>
                      <div className="chip-row">
                        {(prof.tracks || []).map((t) => (
                          <Badge key={t} tone="lavender">
                            {t}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td>
                      {prof.accepting_students === true ? (
                        <Badge tone="mint">Accepting</Badge>
                      ) : prof.accepting_students === false ? (
                        <Badge tone="neutral">Closed</Badge>
                      ) : (
                        <span className="muted-cell">Not specified</span>
                      )}
                    </td>
                    <td className="col-action">
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => setSelectedId(prof.id)}
                      >
                        View profile
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((v) => Math.max(1, v - 1))}
              >
                Previous
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={detail?.full_name || 'Professor Profile'}
        subtitle={
          detail ? [detail.designation, detail.institution].filter(Boolean).join(' · ') : ''
        }
      >
        {detailLoading && <LoadingSpinner label="Loading professor profile..." />}
        {detailError && <StateBanner type="error">{detailError}</StateBanner>}
        {detail && (
          <div className="detail-stack">
            <div className="chip-row">
              {detail.institution_short && <Badge tone="lavender">{detail.institution_short}</Badge>}
              {(detail.tracks || []).map((t) => (
                <Badge key={t} tone="aqua">
                  {t}
                </Badge>
              ))}
              {detail.accepting_students === true && <Badge tone="mint">Accepting students</Badge>}
              {source === 'mock' && <Badge tone="peach">Mock preview</Badge>}
            </div>

            {detail.department_raw && (
              <div>
                <h4>Department</h4>
                <p>{detail.department_raw}</p>
              </div>
            )}

            {detail.lab_name && (
              <div>
                <h4>Research Lab</h4>
                <p>
                  <FlaskConical size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {detail.lab_name}
                </p>
              </div>
            )}

            {detail.research_areas?.length > 0 && (
              <div>
                <h4>Research areas</h4>
                <div className="chip-row">
                  {detail.research_areas.map((a) => (
                    <Badge key={a} tone="neutral">
                      {a}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="detail-links">
              {detail.email && (
                <a className="btn-secondary btn-sm" href={`mailto:${detail.email}`}>
                  <Mail size={14} /> {detail.email}
                </a>
              )}
              {detail.profile_url && (
                <a
                  className="btn-primary btn-sm"
                  href={detail.profile_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open faculty page <ExternalLink size={13} />
                </a>
              )}
              {detail.scholar_or_dblp_url && (
                <a
                  className="btn-secondary btn-sm"
                  href={detail.scholar_or_dblp_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Scholar / DBLP <ExternalLink size={13} />
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
