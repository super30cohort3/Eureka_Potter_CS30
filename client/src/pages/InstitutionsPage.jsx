import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ExternalLink,
  Landmark,
  Mail,
  MapPin,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import {
  Badge,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
  StateBanner,
} from '../components/ui.jsx';
import { getFriendlyErrorMessage } from '../services/api.js';
import { loadInstitutions } from '../services/institutionsService.js';

const TRACKS = [
  { value: '', label: 'All tracks' },
  { value: 'AI_ML', label: 'AI / ML' },
  { value: 'CSE', label: 'CSE' },
  { value: 'ECE_EE', label: 'ECE / EE' },
];

export function InstitutionsPage() {
  const [dataMode, setDataMode] = useState('live');
  const [institutions, setInstitutions] = useState([]);
  const [source, setSource] = useState('live');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [track, setTrack] = useState('');
  const [selected, setSelected] = useState(null);

  const fetchData = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const res = await loadInstitutions({ mode: dataMode, signal });
        setInstitutions(res.items);
        setSource(res.source);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setError(getFriendlyErrorMessage(err));
          setInstitutions([]);
          setSource(dataMode);
        }
      } finally {
        setLoading(false);
      }
    },
    [dataMode]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchData(controller.signal);
    return () => controller.abort();
  }, [fetchData]);

  const filtered = useMemo(() => {
    return institutions.filter((inst) => {
      if (track && !(inst.tracks || []).includes(track)) return false;
      if (search.trim()) {
        const term = search.trim().toLowerCase();
        return (
          (inst.name || '').toLowerCase().includes(term) ||
          (inst.code || '').toLowerCase().includes(term) ||
          (inst.location || '').toLowerCase().includes(term) ||
          (inst.researchAreas || []).some((a) => a.toLowerCase().includes(term))
        );
      }
      return true;
    });
  }, [institutions, search, track]);

  const hasFilters = Boolean(search.trim() || track);

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Research ecosystem"
        title="Institutions"
        description="Explore universities and research institutes with their tracks, focus areas, and associated faculty."
        badge={
          source === 'mock' ? (
            <Badge tone="peach">Temporary mock data</Badge>
          ) : (
            <Badge tone="aqua">Aggregated from GET /api/professors</Badge>
          )
        }
        actions={
          <button
            type="button"
            className={dataMode === 'mock' ? 'btn-secondary is-toggled' : 'btn-secondary'}
            onClick={() => setDataMode((m) => (m === 'live' ? 'mock' : 'live'))}
          >
            {dataMode === 'live' ? 'Use mock preview' : 'Try live API'}
          </button>
        }
      />

      {dataMode === 'mock' && (
        <StateBanner
          type="info"
          title="Showing temporary mock institutions (not live backend data)"
          action={
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => setDataMode('live')}
            >
              Switch to live API
            </button>
          }
        >
          No dedicated <code>/api/institutions</code> endpoint exists yet. Mock records live in{' '}
          <code>src/mocks/institutionsMocks.js</code> for local UI testing.
        </StateBanner>
      )}

      <div className="surface-card filter-bar">
        <div className="form-field">
          <label htmlFor="inst-search">Search institutions</label>
          <div className="input-wrap">
            <Search size={15} />
            <input
              id="inst-search"
              type="text"
              placeholder="Name, code, location, or research area..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="form-field form-field--narrow-md">
          <label htmlFor="inst-track">Track</label>
          <select id="inst-track" value={track} onChange={(e) => setTrack(e.target.value)}>
            {TRACKS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        {hasFilters && (
          <button
            type="button"
            className="btn-secondary filter-bar__submit"
            onClick={() => {
              setSearch('');
              setTrack('');
            }}
          >
            <RotateCcw size={14} /> Reset
          </button>
        )}
      </div>

      {error && (
        <StateBanner
          type="error"
          title="Could not load live institution records"
          action={
            dataMode === 'live' ? (
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => setDataMode('mock')}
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
          <LoadingSpinner label="Loading institutions..." />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No institutions found"
          description="Try broadening your search or track filter."
          action={
            hasFilters ? (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setSearch('');
                  setTrack('');
                }}
              >
                Reset filters
              </button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="results-meta">
            <span>
              Showing <strong>{filtered.length}</strong> institution{filtered.length === 1 ? '' : 's'}
              {source === 'mock' ? ' (mock preview)' : ''}
            </span>
          </div>

          <div className="card-grid-3">
            {filtered.map((inst) => (
              <article key={inst.code} className="surface-card directory-card">
                <div className="directory-card__top">
                  <span className="module-tile__icon tone-aqua">
                    <Landmark size={19} />
                  </span>
                  <div className="chip-row">
                    {inst.type && <Badge tone="neutral">{inst.type}</Badge>}
                    <Badge tone="mint">
                      <Users size={11} /> {inst.facultyCount}
                    </Badge>
                  </div>
                </div>

                <div>
                  <span className="mono-tag">{inst.code}</span>
                  <h3 style={{ marginTop: 4 }}>{inst.name}</h3>
                </div>

                {inst.location && (
                  <p className="directory-card__sub">
                    <MapPin size={13} /> {inst.location}
                  </p>
                )}

                {inst.overview && <p className="directory-card__areas">{inst.overview}</p>}

                {inst.tracks?.length > 0 && (
                  <div className="chip-row">
                    {inst.tracks.map((t) => (
                      <Badge key={t} tone="lavender">
                        {t}
                      </Badge>
                    ))}
                  </div>
                )}

                {inst.researchAreas?.length > 0 && (
                  <p className="directory-card__areas">
                    {inst.researchAreas.slice(0, 4).join(' · ')}
                  </p>
                )}

                <div className="directory-card__foot">
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => setSelected(inst)}
                  >
                    View details
                  </button>
                  {inst.website && (
                    <a
                      href={inst.website}
                      target="_blank"
                      rel="noreferrer"
                      className="link-inline"
                    >
                      Website <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || ''}
        subtitle={
          selected
            ? [selected.code, selected.type, selected.location].filter(Boolean).join(' · ')
            : ''
        }
      >
        {selected && (
          <div className="detail-stack">
            <div className="chip-row">
              {(selected.tracks || []).map((t) => (
                <Badge key={t} tone="lavender">
                  {t}
                </Badge>
              ))}
              <Badge tone="mint">{selected.facultyCount} faculty listed</Badge>
              {source === 'mock' && <Badge tone="peach">Mock preview</Badge>}
            </div>

            {selected.overview && <p>{selected.overview}</p>}

            {selected.researchAreas?.length > 0 && (
              <div>
                <h4>Research areas &amp; specialisations</h4>
                <div className="chip-row">
                  {selected.researchAreas.map((a) => (
                    <Badge key={a} tone="neutral">
                      {a}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {selected.faculty?.length > 0 && (
              <div>
                <h4>Associated faculty</h4>
                <div className="inst-faculty-list">
                  {selected.faculty.slice(0, 8).map((prof) => (
                    <div key={prof.id} className="inst-faculty-row">
                      <div>
                        <strong>{prof.full_name}</strong>
                        <span>{prof.designation || prof.department_raw || 'Faculty'}</span>
                      </div>
                      <div className="btn-group">
                        {prof.email && (
                          <a href={`mailto:${prof.email}`} className="link-inline">
                            <Mail size={13} /> Email
                          </a>
                        )}
                        {prof.profile_url && (
                          <a
                            href={prof.profile_url}
                            target="_blank"
                            rel="noreferrer"
                            className="link-inline"
                          >
                            Profile <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="detail-links">
              <Link to="/professors" className="btn-primary btn-sm" onClick={() => setSelected(null)}>
                Open Professor Directory <ArrowUpRight size={14} />
              </Link>
              {selected.website && (
                <a
                  href={selected.website}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary btn-sm"
                >
                  Official website <ExternalLink size={13} />
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
