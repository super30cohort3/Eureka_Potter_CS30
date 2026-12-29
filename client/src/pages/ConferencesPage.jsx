import React, { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, CalendarDays, MapPin, Search } from 'lucide-react';
import { Badge, EmptyState, PageHeader } from '../components/ui.jsx';
import { useBookmarks } from '../hooks/useBookmarks.js';

const CONFERENCES = [
  {
    id: 'conf-1',
    name: 'NeurIPS',
    fullName: 'Conference on Neural Information Processing Systems',
    track: 'AI_ML',
    tier: 'Core A*',
    cycle: 'Annual (Abstracts typically May)',
    format: 'In-person + Virtual',
  },
  {
    id: 'conf-2',
    name: 'ICML',
    fullName: 'International Conference on Machine Learning',
    track: 'AI_ML',
    tier: 'Core A*',
    cycle: 'Annual (Submissions typically Jan–Feb)',
    format: 'In-person + Virtual',
  },
  {
    id: 'conf-3',
    name: 'CVPR',
    fullName: 'IEEE/CVF Conference on Computer Vision and Pattern Recognition',
    track: 'AI_ML',
    tier: 'Core A*',
    cycle: 'Annual (Submissions typically Nov)',
    format: 'In-person',
  },
  {
    id: 'conf-4',
    name: 'SOSP / OSDI',
    fullName: 'Symposium on Operating Systems Principles',
    track: 'CSE',
    tier: 'Core A*',
    cycle: 'Annual alternating cycle',
    format: 'In-person',
  },
  {
    id: 'conf-5',
    name: 'ICASSP',
    fullName: 'IEEE International Conference on Acoustics, Speech and Signal Processing',
    track: 'ECE_EE',
    tier: 'Core B',
    cycle: 'Annual (Submissions typically Sep)',
    format: 'Hybrid',
  },
  {
    id: 'conf-6',
    name: 'ACM CODS-COMAD',
    fullName: 'Joint International Conference on Data Science & Management of Data',
    track: 'CSE',
    tier: 'Regional Flagship',
    cycle: 'Annual (held in India)',
    format: 'In-person',
  },
];

export function ConferencesPage() {
  const [track, setTrack] = useState('ALL');
  const [q, setQ] = useState('');
  const { toggle, isSaved } = useBookmarks('eureka_saved_conferences');

  const filtered = useMemo(() => {
    return CONFERENCES.filter((c) => {
      if (track !== 'ALL' && c.track !== track) return false;
      if (q.trim()) {
        const term = q.trim().toLowerCase();
        return (
          c.name.toLowerCase().includes(term) ||
          c.fullName.toLowerCase().includes(term) ||
          c.tier.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [track, q]);

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Venues"
        title="Conferences"
        description="Explore flagship and regional academic conferences aligned with your research track."
        badge={<Badge tone="pink">Preview catalog · API pending</Badge>}
      />

      <div className="surface-card filter-bar">
        <div className="form-field">
          <label htmlFor="conf-track">Track</label>
          <select id="conf-track" value={track} onChange={(e) => setTrack(e.target.value)}>
            <option value="ALL">All tracks</option>
            <option value="AI_ML">AI / ML</option>
            <option value="CSE">CSE</option>
            <option value="ECE_EE">ECE / EE</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="conf-q">Search venues</label>
          <div className="input-wrap">
            <Search size={15} />
            <input
              id="conf-q"
              type="text"
              placeholder="e.g. NeurIPS, vision, systems"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No conferences found" description="Try changing the track or search term." />
      ) : (
        <div className="card-grid-3">
          {filtered.map((conf) => {
            const saved = isSaved(conf.id);
            return (
              <article key={conf.id} className="surface-card directory-card">
                <div className="directory-card__top">
                  <div className="chip-row">
                    <Badge tone="lavender">{conf.track}</Badge>
                    <Badge tone="peach">{conf.tier}</Badge>
                  </div>
                  <button
                    type="button"
                    className={`ui-icon-btn ${saved ? 'is-saved' : ''}`}
                    onClick={() => toggle(conf.id)}
                    aria-label={saved ? 'Remove bookmark' : 'Save conference'}
                  >
                    {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                  </button>
                </div>
                <h3>{conf.name}</h3>
                <p className="directory-card__areas">{conf.fullName}</p>
                <p className="directory-card__sub"><CalendarDays size={13} /> {conf.cycle}</p>
                <p className="directory-card__sub"><MapPin size={13} /> {conf.format}</p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
