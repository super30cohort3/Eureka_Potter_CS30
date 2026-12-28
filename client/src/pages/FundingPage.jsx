import React, { useMemo, useState } from 'react';
import { Award, Bookmark, BookmarkCheck, CalendarDays, Search } from 'lucide-react';
import { Badge, EmptyState, PageHeader } from '../components/ui.jsx';
import { useBookmarks } from '../hooks/useBookmarks.js';

const OPPORTUNITIES = [
  {
    id: 'fund-1',
    title: 'Undergraduate Research Seed Grant',
    provider: 'Institutional Innovation Cell',
    type: 'Grant',
    amount: 'Up to ₹50,000',
    eligibility: 'UG / PG students with a faculty advisor',
    deadline: 'Rolling semester cycles',
    tags: ['Hardware', 'Software', 'Prototype'],
  },
  {
    id: 'fund-2',
    title: 'National Summer Research Fellowship',
    provider: 'Academic Science Academies',
    type: 'Fellowship',
    amount: 'Monthly stipend + travel',
    eligibility: '2nd–3rd year UG & 1st year PG students',
    deadline: 'Annual (check official portal)',
    tags: ['CSE', 'AI_ML', 'ECE_EE'],
  },
  {
    id: 'fund-3',
    title: 'Student Conference Travel Support',
    provider: 'ACM / IEEE Student Chapters',
    type: 'Travel Award',
    amount: 'Registration + partial airfare',
    eligibility: 'Students with accepted peer-reviewed papers',
    deadline: '6–8 weeks before conference',
    tags: ['Publishing', 'Travel'],
  },
  {
    id: 'fund-4',
    title: 'Open-Source Science Micro-Fellowship',
    provider: 'Community Research Foundations',
    type: 'Fellowship',
    amount: 'Project-based stipend',
    eligibility: 'Independent & student contributors',
    deadline: 'Quarterly cohorts',
    tags: ['Open Source', 'Reproducibility'],
  },
];

export function FundingPage() {
  const [type, setType] = useState('ALL');
  const [q, setQ] = useState('');
  const { toggle, isSaved } = useBookmarks('eureka_saved_funding');

  const filtered = useMemo(() => {
    return OPPORTUNITIES.filter((item) => {
      if (type !== 'ALL' && item.type !== type) return false;
      if (q.trim()) {
        const term = q.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(term) ||
          item.provider.toLowerCase().includes(term) ||
          item.tags.some((t) => t.toLowerCase().includes(term))
        );
      }
      return true;
    });
  }, [type, q]);

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Support"
        title="Funding Opportunities"
        description="Track grants, fellowships, and travel awards that help move your research forward."
        badge={<Badge tone="lemon">Preview catalog · API pending</Badge>}
      />

      <div className="surface-card filter-bar">
        <div className="form-field">
          <label htmlFor="fund-type">Funding type</label>
          <select id="fund-type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="ALL">All types</option>
            <option value="Grant">Grant</option>
            <option value="Fellowship">Fellowship</option>
            <option value="Travel Award">Travel Award</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="fund-q">Search grants or eligibility</label>
          <div className="input-wrap">
            <Search size={15} />
            <input
              id="fund-q"
              type="text"
              placeholder="e.g. fellowship, travel, UG"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Award} title="No funding opportunities found" description="Try another type or keyword." />
      ) : (
        <div className="card-grid-2">
          {filtered.map((item) => {
            const saved = isSaved(item.id);
            return (
              <article key={item.id} className="surface-card directory-card">
                <div className="directory-card__top">
                  <div className="chip-row">
                    <Badge tone="lemon">{item.type}</Badge>
                    <Badge tone="mint">{item.amount}</Badge>
                  </div>
                  <button
                    type="button"
                    className={`ui-icon-btn ${saved ? 'is-saved' : ''}`}
                    onClick={() => toggle(item.id)}
                    aria-label={saved ? 'Remove bookmark' : 'Save funding opportunity'}
                  >
                    {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                  </button>
                </div>
                <h3>{item.title}</h3>
                <p className="directory-card__sub">{item.provider}</p>
                <p className="directory-card__areas">
                  <strong>Eligibility:</strong> {item.eligibility}
                </p>
                <p className="directory-card__sub">
                  <CalendarDays size={13} /> {item.deadline}
                </p>
                <div className="chip-row">
                  {item.tags.map((t) => <Badge key={t} tone="neutral">{t}</Badge>)}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
