import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  ExternalLink,
  FlaskConical,
  Mail,
  RotateCcw,
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import { Badge, EmptyState, Modal, PageHeader, StateBanner } from '../components/ui.jsx';
import {
  DEFAULT_INSTITUTION_SUGGESTIONS,
  RESEARCH_TRACK_OPTIONS,
  clampScore,
  getDefaultMatchingMode,
  getMatchStrength,
} from '../config/matchingConfig.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getFriendlyErrorMessage } from '../services/api.js';
import { loadProfessorMatches } from '../services/matchingService.js';
import { hasProfileData } from '../services/userApi.js';

function OverallScoreRing({ score, strength, size = 76 }) {
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div
      className="overall-ring"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Overall match score ${score}% — ${strength.label}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strength.trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strength.color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="overall-ring__label">
        <strong>{score}%</strong>
      </div>
    </div>
  );
}

function MatchCardSkeleton() {
  return (
    <div className="surface-card match-card match-skeleton" aria-hidden="true">
      <div className="match-card__head">
        <div className="skeleton-col">
          <div className="skeleton-line skeleton-line--xs" />
          <div className="skeleton-line skeleton-line--lg" />
          <div className="skeleton-line skeleton-line--md" />
        </div>
        <div className="skeleton-circle" />
      </div>
      <div className="skeleton-line skeleton-line--bar" />
      <div className="skeleton-box" />
      <div className="skeleton-chips">
        <div className="skeleton-pill" />
        <div className="skeleton-pill" />
        <div className="skeleton-pill" />
      </div>
    </div>
  );
}

export function MatchingPage({ previewMode = false }) {
  const { user, isAuthenticated } = useAuth();
  const [dataMode, setDataMode] = useState(() => (previewMode ? 'mock' : getDefaultMatchingMode()));
  const [track, setTrack] = useState('');
  const [institution, setInstitution] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(20);

  const [matches, setMatches] = useState([]);
  const [source, setSource] = useState(dataMode);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedMatch, setSelectedMatch] = useState(null);

  const profileReady = hasProfileData(user);

  const runMatching = useCallback(
    async ({
      nextTrack = track,
      nextInstitution = institution,
      nextQ = q,
      nextLimit = limit,
      nextMode = dataMode,
      signal,
    } = {}) => {
      setError('');
      setLoading(true);
      try {
        const result = await loadProfessorMatches(
          {
            track: nextTrack || undefined,
            institution: nextInstitution.trim() || undefined,
            q: nextQ.trim() || undefined,
            limit: nextLimit,
          },
          { mode: nextMode, signal }
        );
        setMatches(result.items);
        setSource(result.source);
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setError(getFriendlyErrorMessage(err));
        setMatches([]);
        setSource(nextMode);
      } finally {
        setLoading(false);
      }
    },
    [track, institution, q, limit, dataMode]
  );

  // Auto-load on initial mount and whenever dataMode changes
  useEffect(() => {
    const controller = new AbortController();
    runMatching({ nextMode: dataMode, signal: controller.signal });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataMode]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    runMatching();
  };

  const handleResetFilters = () => {
    setTrack('');
    setInstitution('');
    setQ('');
    setLimit(20);
    runMatching({ nextTrack: '', nextInstitution: '', nextQ: '', nextLimit: 20 });
  };

  const hasActiveFilters = Boolean(track || institution.trim() || q.trim());

  const handleTrackChange = (value) => {
    setTrack(value);
    if (dataMode === 'mock') {
      runMatching({ nextTrack: value });
    }
  };

  const handleLimitChange = (value) => {
    const num = Number(value);
    setLimit(num);
    if (dataMode === 'mock') {
      runMatching({ nextLimit: num });
    }
  };

  const handleSwitchMode = (nextMode) => {
    setError('');
    setDataMode(nextMode);
  };

  const selectedProf = selectedMatch?.professor || null;
  const selectedScore = selectedMatch ? clampScore(selectedMatch.score) : 0;
  const selectedStrength = getMatchStrength(selectedScore);

  return (
    <div className="page-stack">
      <PageHeader
        kicker="AI intelligence"
        title="Smart Matching"
        description="Recommendations grouped by how closely your research interests and experience align."
        badge={
          source === 'mock' ? (
            <Badge tone="peach">Temporary mock data</Badge>
          ) : (
            <Badge tone="mint">Live · POST /api/ai/match</Badge>
          )
        }
        actions={
          <div className="btn-group">
            {isAuthenticated && (
              <Link to="/profile" className="btn-secondary">
                <User size={15} /> Update profile
              </Link>
            )}
            <button
              type="button"
              className={dataMode === 'mock' ? 'btn-secondary is-toggled' : 'btn-secondary'}
              onClick={() => handleSwitchMode(dataMode === 'mock' ? 'live' : 'mock')}
            >
              {dataMode === 'mock' ? 'Try live API' : 'Use mock preview'}
            </button>
          </div>
        }
      />

      {dataMode === 'mock' && (
        <StateBanner
          type="info"
          title="Showing temporary mock recommendations (not real AI output)"
          action={
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => handleSwitchMode('live')}
            >
              Connect live POST /api/ai/match
            </button>
          }
        >
          Using backend-approved dummy data from <code>src/mocks/matchingMocks.js</code> so you can
          test ranking, filters, and card layouts locally while the backend is disconnected. Set{' '}
          <code>VITE_USE_MOCK_MATCHING=false</code> once the Express server is running.
        </StateBanner>
      )}

      {dataMode === 'live' && isAuthenticated && !profileReady && (
        <StateBanner
          type="info"
          title="Profile incomplete"
          action={
            <Link to="/profile" className="btn-secondary btn-sm">
              Complete profile
            </Link>
          }
        >
          Live Smart Matching compares professors against your profile. Add at least one field in
          your profile before running the live API.
        </StateBanner>
      )}

      <form className="surface-card filter-bar" onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="match-track">Research track</label>
          <select
            id="match-track"
            value={track}
            onChange={(e) => handleTrackChange(e.target.value)}
          >
            {RESEARCH_TRACK_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor="match-inst">Institution</label>
          <input
            id="match-inst"
            type="text"
            list="match-inst-options"
            maxLength={50}
            placeholder="All institutions (e.g. NITT)"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
          />
          <datalist id="match-inst-options">
            {DEFAULT_INSTITUTION_SUGGESTIONS.map((code) => (
              <option key={code} value={code} />
            ))}
          </datalist>
        </div>

        <div className="form-field">
          <label htmlFor="match-q">Search query</label>
          <div className="input-wrap">
            <Search size={15} />
            <input
              id="match-q"
              type="text"
              maxLength={100}
              placeholder="Name, area, or keyword..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        <div className="form-field form-field--narrow">
          <label htmlFor="match-limit">Show</label>
          <select
            id="match-limit"
            value={limit}
            onChange={(e) => handleLimitChange(e.target.value)}
          >
            {[10, 20, 30, 50].map((n) => (
              <option key={n} value={n}>
                Top {n}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="btn-primary filter-bar__submit" disabled={loading}>
          <Sparkles size={15} /> {loading ? 'Matching...' : 'Apply'}
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            className="btn-secondary filter-bar__submit"
            onClick={handleResetFilters}
            disabled={loading}
          >
            <RotateCcw size={14} /> Reset
          </button>
        )}
      </form>

      {error && (
        <StateBanner
          type="error"
          title="Could not load recommendations"
          action={
            <div className="btn-group">
              <button type="button" className="btn-secondary btn-sm" onClick={() => runMatching()}>
                <RotateCcw size={14} /> Retry
              </button>
              {dataMode === 'live' && (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => handleSwitchMode('mock')}
                >
                  View temporary mock data
                </button>
              )}
            </div>
          }
        >
          {error}
        </StateBanner>
      )}

      {loading && (
        <section className="section-block" aria-busy="true" aria-label="Loading recommendations">
          <div className="match-grid">
            <MatchCardSkeleton />
            <MatchCardSkeleton />
            <MatchCardSkeleton />
            <MatchCardSkeleton />
          </div>
        </section>
      )}

      {!loading && !error && matches.length === 0 && (
        <EmptyState
          icon={Search}
          title="No matching professors found"
          description="Try broadening your research track, institution, or search query."
          action={
            <button type="button" className="btn-primary" onClick={handleResetFilters}>
              <RotateCcw size={15} /> Reset filters
            </button>
          }
        />
      )}

      {!loading && matches.length > 0 && (
        <section className="section-block">
          <div className="section-block__head">
            <h2>
              {matches.length} Recommended {matches.length === 1 ? 'Professor' : 'Professors'}
            </h2>
            <p>
              Ranked by research relevance ({source === 'mock' ? 'mock preview' : 'live API'}).
            </p>
          </div>

          <div className="match-grid">
            {matches.map((item, idx) => {
              const prof = item.professor || {};
              const score = clampScore(item.score);
              const strength =
                item.match_strength === 'high' ||
                item.match_strength === 'moderate' ||
                item.match_strength === 'low'
                  ? getMatchStrength(
                      item.match_strength === 'high'
                        ? 85
                        : item.match_strength === 'moderate'
                          ? 55
                          : 20
                    )
                  : getMatchStrength(score);

              return (
                <article key={item.professor_id || idx} className="surface-card match-card">
                  <div className="match-card__head">
                    <div className="match-card__identity">
                      <div className="match-card__badges">
                        <span className="mono-tag">#{idx + 1}</span>
                        <span className={`fit-pill fit-pill--${strength.key}`}>
                          <span
                            className="fit-dot"
                            style={{ backgroundColor: strength.color }}
                            aria-hidden="true"
                          />
                          {strength.label}
                        </span>
                        {prof.accepting_students === true && (
                          <Badge tone="mint">Accepting students</Badge>
                        )}
                      </div>
                      <h3>{prof.full_name || 'Professor'}</h3>
                      <p className="match-card__sub">
                        {prof.designation}
                        {prof.designation && prof.institution ? ' · ' : ''}
                        {prof.institution || prof.institution_short}
                      </p>
                    </div>
                    <div className={`match-fit-label match-fit-label--${strength.key}`}>
                      <span
                        className="fit-dot"
                        style={{ backgroundColor: strength.color }}
                        aria-hidden="true"
                      />
                      {strength.label}
                    </div>
                  </div>

                  {/* Single qualitative overall fit bar (no numeric % or sub-criterion scores) */}
                  <div className="fit-indicator" aria-label={`Overall fit: ${strength.label}`}>
                    <div className="fit-indicator__track">
                      <div
                        className="fit-indicator__fill"
                        style={{
                          width:
                            strength.key === 'high'
                              ? '88%'
                              : strength.key === 'moderate'
                                ? '58%'
                                : '28%',
                          backgroundColor: strength.color,
                        }}
                      />
                    </div>
                  </div>

                  {item.reason && (
                    <div className="match-reason">
                      <strong>
                        {source === 'mock' ? 'Sample explanation (mock data)' : 'Why recommended'}
                      </strong>
                      <p>{item.reason}</p>
                    </div>
                  )}

                  {prof.tracks?.length > 0 && (
                    <div className="chip-row">
                      {prof.tracks.map((t) => (
                        <Badge key={t} tone="lavender">
                          {t}
                        </Badge>
                      ))}
                      {prof.institution_short && (
                        <Badge tone="neutral">
                          <Building2 size={11} /> {prof.institution_short}
                        </Badge>
                      )}
                    </div>
                  )}

                  {prof.research_areas?.length > 0 && (
                    <div className="chip-row">
                      {prof.research_areas.slice(0, 6).map((area) => (
                        <Badge key={area} tone="neutral">
                          {area}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="match-card__foot">
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => setSelectedMatch(item)}
                    >
                      Explore / View Profile
                    </button>
                    {prof.email && (
                      <a href={`mailto:${prof.email}`} className="link-inline">
                        <Mail size={14} /> Email
                      </a>
                    )}
                    {prof.profile_url && (
                      <a
                        href={prof.profile_url}
                        target="_blank"
                        rel="noreferrer"
                        className="link-inline"
                      >
                        Faculty page <ExternalLink size={13} />
                      </a>
                    )}
                    {prof.scholar_or_dblp_url && (
                      <a
                        href={prof.scholar_or_dblp_url}
                        target="_blank"
                        rel="noreferrer"
                        className="link-inline"
                      >
                        Scholar/DBLP <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <Modal
        open={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        title={selectedProf?.full_name || 'Professor Profile'}
        subtitle={
          selectedProf
            ? [selectedProf.designation, selectedProf.institution].filter(Boolean).join(' · ')
            : ''
        }
      >
        {selectedMatch && selectedProf && (
          <div className="detail-stack">
            <div className="modal-match-summary"><Badge tone={selectedStrength.tone}>{selectedStrength.label} fit</Badge>{source === 'mock' && <Badge tone="peach">Mock preview</Badge>}{selectedProf.accepting_students === true && <Badge tone="mint">Accepting students</Badge>}</div>

            {selectedMatch.reason && (
              <div className="match-reason">
                <strong>
                  {source === 'mock' ? 'Sample explanation (mock data)' : 'Why recommended'}
                </strong>
                <p>{selectedMatch.reason}</p>
              </div>
            )}

            {selectedProf.department_raw && (
              <div>
                <h4>Department</h4>
                <p>{selectedProf.department_raw}</p>
              </div>
            )}

            {selectedProf.lab_name && (
              <div>
                <h4>Research Lab</h4>
                <p>
                  <FlaskConical size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {selectedProf.lab_name}
                </p>
              </div>
            )}

            {selectedProf.research_areas?.length > 0 && (
              <div>
                <h4>Research areas</h4>
                <div className="chip-row">
                  {selectedProf.research_areas.map((area) => (
                    <Badge key={area} tone="neutral">
                      {area}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="detail-links">
              {selectedProf.email && (
                <a href={`mailto:${selectedProf.email}`} className="btn-secondary btn-sm">
                  <Mail size={14} /> {selectedProf.email}
                </a>
              )}
              {selectedProf.profile_url && (
                <a
                  href={selectedProf.profile_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary btn-sm"
                >
                  Open faculty page <ExternalLink size={14} />
                </a>
              )}
              {selectedProf.scholar_or_dblp_url && (
                <a
                  href={selectedProf.scholar_or_dblp_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary btn-sm"
                >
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
