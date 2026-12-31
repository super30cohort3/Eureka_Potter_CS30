import React, { useEffect, useState } from 'react';
import {
  Award,
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  FolderKanban,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader, StateBanner } from '../components/ui.jsx';
import { useBookmarks } from '../hooks/useBookmarks.js';
import { OPPORTUNITY_CATEGORIES } from '../mocks/opportunitiesMocks.js';
import { loadOpportunities } from '../services/opportunitiesService.js';

const CATEGORY_ICON = {
  conferences: CalendarDays,
  projects: FolderKanban,
  funding: Award,
};

const CATEGORY_TONE = {
  conferences: 'lavender',
  projects: 'aqua',
  funding: 'peach',
};

const CATEGORY_LABEL = {
  conferences: 'Conference',
  projects: 'Open Project',
  funding: 'Funding',
};

export function OpportunitiesPage({ defaultCategory = 'conferences' }) {
  const [category, setCategory] = useState(defaultCategory);
  const [track, setTrack] = useState('ALL');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('deadline');
  const [onlySaved, setOnlySaved] = useState(false);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  const { toggle, isSaved } = useBookmarks('eureka_saved_opportunities');

  useEffect(() => {
    setCategory(defaultCategory);
  }, [defaultCategory]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadOpportunities({ category, track, q, sort }).then((res) => {
      if (active) {
        setItems(res.items);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [category, track, q, sort]);

  const displayed = onlySaved ? items.filter((item) => isSaved(item.id)) : items;
  const hasFilters = Boolean(track !== 'ALL' || q.trim() || onlySaved || sort !== 'deadline');

  const resetFilters = () => {
    setTrack('ALL');
    setQ('');
    setSort('deadline');
    setOnlySaved(false);
  };

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Research ecosystem"
        title="Opportunities"
        description="Explore Conferences, Open Projects, and Funding Opportunities in one organized place."
        badge={<Badge tone="peach">Sample mock data · API pending</Badge>}
      />

      <StateBanner type="info" title="Preview entries only — no live opportunities API yet">
        These records are clearly labelled placeholders from <code>src/mocks/opportunitiesMocks.js</code>{' '}
        for local frontend testing. Do not rely on sample deadlines or eligibility details as real calls.
      </StateBanner>

      {/* Category tabs */}
      <div className="opp-tabs" role="tablist" aria-label="Opportunity categories">
        {OPPORTUNITY_CATEGORIES.map((cat) => {
          const Icon = CATEGORY_ICON[cat.key];
          const active = category === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              role="tab"
              aria-selected={active}
              className={`opp-tab ${active ? `is-active tone-${cat.tone}` : ''}`}
              onClick={() => setCategory(cat.key)}
            >
              <Icon size={16} />
              <span>{cat.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={category === 'all'}
          className={`opp-tab ${category === 'all' ? 'is-active tone-mint' : ''}`}
          onClick={() => setCategory('all')}
        >
          <span>All categories</span>
        </button>
      </div>

      {/* Filters */}
      <div className="surface-card filter-bar">
        <div className="form-field">
          <label htmlFor="opp-q">Search opportunities</label>
          <div className="input-wrap">
            <Search size={15} />
            <input
              id="opp-q"
              type="text"
              placeholder="Title, organiser, skill, or topic..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        <div className="form-field form-field--narrow-md">
          <label htmlFor="opp-track">Track</label>
          <select id="opp-track" value={track} onChange={(e) => setTrack(e.target.value)}>
            <option value="ALL">All tracks</option>
            <option value="AI_ML">AI / ML</option>
            <option value="CSE">CSE</option>
            <option value="ECE_EE">ECE / EE</option>
          </select>
        </div>

        <div className="form-field form-field--narrow-md">
          <label htmlFor="opp-sort">Sort by</label>
          <select id="opp-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="deadline">Upcoming / Priority</option>
            <option value="title-asc">Title · A–Z</option>
            <option value="title-desc">Title · Z–A</option>
          </select>
        </div>

        <button
          type="button"
          className={`btn-secondary filter-bar__submit ${onlySaved ? 'is-toggled' : ''}`}
          onClick={() => setOnlySaved((v) => !v)}
        >
          <Bookmark size={15} /> {onlySaved ? 'Saved only' : 'Saved'}
        </button>

        {hasFilters && (
          <button type="button" className="btn-secondary filter-bar__submit" onClick={resetFilters}>
            <RotateCcw size={14} /> Reset
          </button>
        )}
      </div>

      {loading ? (
        <div className="surface-card loading-panel">
          <LoadingSpinner label="Loading opportunities..." />
        </div>
      ) : displayed.length === 0 ? (
        <EmptyState
          icon={CATEGORY_ICON[category] || FolderKanban}
          title="No opportunities match your filters"
          description="Try changing your category, clearing search, or disabling Saved only."
          action={
            hasFilters ? (
              <button type="button" className="btn-primary" onClick={resetFilters}>
                Reset filters
              </button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="results-meta">
            <span>
              Showing <strong>{displayed.length}</strong> sample{' '}
              {displayed.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>

          <div className="card-grid-2">
            {displayed.map((item) => {
              const saved = isSaved(item.id);
              return (
                <article key={item.id} className="surface-card directory-card">
                  <div className="directory-card__top">
                    <div className="chip-row">
                      <Badge tone={CATEGORY_TONE[item.category] || 'neutral'}>
                        {CATEGORY_LABEL[item.category] || item.category}
                      </Badge>
                      {item.track !== 'ALL' && <Badge tone="neutral">{item.track}</Badge>}
                      <Badge tone="peach">Sample</Badge>
                    </div>
                    <button
                      type="button"
                      className={`ui-icon-btn ${saved ? 'is-saved' : ''}`}
                      onClick={() => toggle(item.id)}
                      aria-label={saved ? 'Remove bookmark' : 'Save opportunity'}
                    >
                      {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                    </button>
                  </div>

                  <h3>{item.title}</h3>
                  <p className="directory-card__sub">
                    <Users size={13} /> {item.organiser}
                  </p>
                  <p className="directory-card__areas">{item.description}</p>

                  <div className="opp-meta-grid">
                    <div>
                      <span>Deadline</span>
                      <strong>{item.deadline}</strong>
                    </div>
                    <div>
                      <span>Format</span>
                      <strong>{item.format}</strong>
                    </div>
                    <div className="opp-meta-grid__full">
                      <span>Eligibility</span>
                      <strong>{item.eligibility}</strong>
                    </div>
                  </div>

                  {item.tags?.length > 0 && (
                    <div className="chip-row">
                      {item.tags.map((tag) => (
                        <Badge key={tag} tone="neutral">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="directory-card__foot">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => setSelected(item)}
                    >
                      View details
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || ''}
        subtitle={selected ? `${selected.organiser} · ${selected.format}` : ''}
      >
        {selected && (
          <div className="detail-stack">
            <div className="chip-row">
              <Badge tone={CATEGORY_TONE[selected.category] || 'neutral'}>
                {CATEGORY_LABEL[selected.category]}
              </Badge>
              <Badge tone="peach">Sample placeholder</Badge>
            </div>
            <p>{selected.description}</p>
            <div>
              <h4>Eligibility</h4>
              <p>{selected.eligibility}</p>
            </div>
            <div>
              <h4>Deadline</h4>
              <p>{selected.deadline}</p>
            </div>
            {selected.highlights?.length > 0 && (
              <div>
                <h4>Notes &amp; details</h4>
                <ol className="numbered-list">
                  {selected.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
