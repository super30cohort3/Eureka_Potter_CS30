import React, { useMemo, useState } from 'react';
import { BookOpen, Bookmark, BookmarkCheck, ExternalLink, Search } from 'lucide-react';
import { Badge, EmptyState, PageHeader } from '../components/ui.jsx';
import { useBookmarks } from '../hooks/useBookmarks.js';

const RESOURCES = [
  {
    id: 'res-1',
    title: 'How to Read a Paper (S. Keshav)',
    category: 'Guide',
    description: 'The classic three-pass method for reading academic papers efficiently without losing rigor.',
    url: 'https://web.stanford.edu/class/ee384m/Handouts/HowtoReadPaper.pdf',
    tags: ['Literature Review', 'Beginner'],
  },
  {
    id: 'res-2',
    title: 'arXiv CS & AI Preprints',
    category: 'Paper Index',
    description: 'Open-access archive for recent preprints in Computer Science, Machine Learning, and Electrical Engineering.',
    url: 'https://arxiv.org/list/cs/recent',
    tags: ['Preprints', 'Open Access'],
  },
  {
    id: 'res-3',
    title: 'DBLP Computer Science Bibliography',
    category: 'Paper Index',
    description: 'Curated publication records, venue listings, and author profiles across computer science.',
    url: 'https://dblp.org/',
    tags: ['Citations', 'Authors'],
  },
  {
    id: 'res-4',
    title: 'Papers with Code',
    category: 'Tool',
    description: 'Link recent ML research papers directly to open-source implementations and benchmark leaderboards.',
    url: 'https://paperswithcode.com/',
    tags: ['Benchmarks', 'Code'],
  },
  {
    id: 'res-5',
    title: 'Zotero Reference Manager',
    category: 'Tool',
    description: 'Free, open-source tool to collect, organize, annotate, and cite research papers.',
    url: 'https://www.zotero.org/',
    tags: ['Citations', 'Workflow'],
  },
  {
    id: 'res-6',
    title: 'OpenAlex Open Research Catalog',
    category: 'Dataset',
    description: 'Open catalog of scholarly papers, authors, institutions, and concepts for large-scale discovery.',
    url: 'https://openalex.org/',
    tags: ['Metadata', 'API'],
  },
];

export function ResourcesPage() {
  const [category, setCategory] = useState('ALL');
  const [q, setQ] = useState('');
  const { toggle, isSaved } = useBookmarks('eureka_saved_resources');

  const filtered = useMemo(() => {
    return RESOURCES.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (q.trim()) {
        const term = q.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(term) ||
          item.description.toLowerCase().includes(term) ||
          item.tags.some((t) => t.toLowerCase().includes(term))
        );
      }
      return true;
    });
  }, [category, q]);

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Knowledge base"
        title="Resource Repository"
        description="Essential guides, paper indexes, datasets, and citation tools kept close to your work."
        badge={<Badge tone="mint">Curated links</Badge>}
      />

      <div className="surface-card filter-bar">
        <div className="form-field">
          <label htmlFor="res-cat">Category</label>
          <select id="res-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="ALL">All categories</option>
            <option value="Guide">Guides</option>
            <option value="Paper Index">Paper Indexes</option>
            <option value="Tool">Tools</option>
            <option value="Dataset">Datasets</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="res-q">Search resources</label>
          <div className="input-wrap">
            <Search size={15} />
            <input
              id="res-q"
              type="text"
              placeholder="e.g. Zotero, arXiv, reading"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={BookOpen} title="No resources match" description="Try broadening your category or search term." />
      ) : (
        <div className="card-grid-3">
          {filtered.map((res) => {
            const saved = isSaved(res.id);
            return (
              <article key={res.id} className="surface-card directory-card">
                <div className="directory-card__top">
                  <Badge tone="aqua">{res.category}</Badge>
                  <button
                    type="button"
                    className={`ui-icon-btn ${saved ? 'is-saved' : ''}`}
                    onClick={() => toggle(res.id)}
                    aria-label={saved ? 'Remove bookmark' : 'Save resource'}
                  >
                    {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
                  </button>
                </div>
                <h3>{res.title}</h3>
                <p className="directory-card__areas">{res.description}</p>
                <div className="chip-row">
                  {res.tags.map((t) => <Badge key={t} tone="neutral">{t}</Badge>)}
                </div>
                <div className="directory-card__foot">
                  <a href={res.url} target="_blank" rel="noreferrer" className="link-inline">
                    Open resource <ExternalLink size={14} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
