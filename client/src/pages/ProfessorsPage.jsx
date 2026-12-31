import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Mail, Search, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, EmptyState, LoadingSpinner, Modal, PageHeader, StateBanner } from '../components/ui.jsx';
import { getFriendlyErrorMessage } from '../services/api.js';
import { getProfessorById, listProfessors } from '../services/professorApi.js';

const TRACKS = [{ value: '', label: 'All tracks' }, { value: 'AI_ML', label: 'AI / ML' }, { value: 'CSE', label: 'CSE' }, { value: 'ECE_EE', label: 'ECE / EE' }];

export function ProfessorsPage({ embedded = false }) {
  const [track, setTrack] = useState('');
  const [institution, setInstitution] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('name-asc');
  const [page, setPage] = useState(1);
  const [professors, setProfessors] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const limit = 50;

  const fetchList = useCallback(async (signal) => {
    setLoading(true); setError('');
    try {
      const res = await listProfessors({ track: track || undefined, institution: institution.trim() || undefined, q: q.trim() || undefined, page, limit }, signal);
      setProfessors(res.data); setTotal(res.total);
    } catch (err) {
      if (err?.name !== 'AbortError') { setError(getFriendlyErrorMessage(err)); setProfessors([]); setTotal(0); }
    } finally { setLoading(false); }
  }, [track, institution, q, page]);

  useEffect(() => { const c = new AbortController(); fetchList(c.signal); return () => c.abort(); }, [fetchList]);
  useEffect(() => {
    if (!selectedId) return;
    const c = new AbortController(); setDetail(null); setDetailError(''); setDetailLoading(true);
    getProfessorById(selectedId, c.signal).then(setDetail).catch((err) => { if (err?.name !== 'AbortError') setDetailError(getFriendlyErrorMessage(err)); }).finally(() => setDetailLoading(false));
    return () => c.abort();
  }, [selectedId]);

  const sorted = useMemo(() => [...professors].sort((a, b) => {
    if (sort === 'name-desc') return (b.full_name || '').localeCompare(a.full_name || '');
    if (sort === 'institution-asc') return (a.institution || '').localeCompare(b.institution || '');
    if (sort === 'institution-desc') return (b.institution || '').localeCompare(a.institution || '');
    if (sort === 'accepting') return Number(b.accepting_students === true) - Number(a.accepting_students === true);
    return (a.full_name || '').localeCompare(b.full_name || '');
  }), [professors, sort]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return <div className="page-stack">
    {!embedded && <PageHeader kicker="Research ecosystem" title="Professors & Mentors" description="A searchable faculty directory. Compare institutions, research areas and student availability." actions={<Link to="/ai/match" className="btn-primary"><Sparkles size={15}/> Find relevant mentors</Link>} />}
    {embedded && <div className="embedded-directory-heading"><div><span className="section-kicker">THE FACULTY DIRECTORY</span><h2>Find your research mentor.</h2><p>Search the same live faculty directory used across EUREKA.</p></div></div>}
    <div className="surface-card directory-toolbar">
      <label>Research track<select value={track} onChange={(e) => { setPage(1); setTrack(e.target.value); }}>{TRACKS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
      <label>Institution<input value={institution} onChange={(e) => { setPage(1); setInstitution(e.target.value); }} placeholder="Institution name or code"/></label>
      <label>Search faculty / domain<div className="input-wrap"><Search size={15}/><input value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} placeholder="Name or research area"/></div></label>
      <label>Sort by<select value={sort} onChange={(e) => setSort(e.target.value)}><option value="name-asc">Name · A–Z</option><option value="name-desc">Name · Z–A</option><option value="institution-asc">Institution · A–Z</option><option value="institution-desc">Institution · Z–A</option><option value="accepting">Accepting students first</option></select></label>
    </div>
    {error && <StateBanner type="error" title="Could not load professors">{error}</StateBanner>}
    {loading ? <div className="surface-card loading-panel"><LoadingSpinner label="Loading faculty directory..."/></div> : sorted.length === 0 ? <EmptyState icon={Users} title="No professors found" description="Try broadening your filters or check that the faculty directory is connected."/> : <>
      <div className="results-meta"><span>{total} faculty records</span><span>Page {page} of {totalPages}</span></div>
      <div className="surface-card directory-table-wrap"><table className="directory-table"><thead><tr><th>Professor</th><th>Email</th><th>Institution</th><th>Research domains</th><th>Availability</th><th></th></tr></thead><tbody>
        {sorted.map((prof) => <tr key={prof.id}>
          <td><button className="directory-name" type="button" onClick={() => setSelectedId(prof.id)}>{prof.full_name || 'Faculty member'}</button><small>{prof.designation || prof.department_raw || 'Faculty'}</small></td>
          <td>{prof.email ? <a href={`mailto:${prof.email}`} className="link-inline"><Mail size={13}/> Email</a> : '—'}</td>
          <td>{prof.institution || prof.institution_short || '—'}</td>
          <td><div className="directory-domain-list">{(prof.research_areas || []).slice(0, 3).map((area) => <span key={area}>{area}</span>)}</div></td>
          <td>{prof.accepting_students === true ? <Badge tone="mint">Accepting</Badge> : <span className="muted-cell">Not specified</span>}</td>
          <td><button type="button" className="btn-secondary btn-sm" onClick={() => setSelectedId(prof.id)}>Details</button></td>
        </tr>)}
      </tbody></table></div>
      {totalPages > 1 && <div className="pagination"><button className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((v) => Math.max(1, v - 1))}>Previous</button><span>Page {page} of {totalPages}</span><button className="btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage((v) => Math.min(totalPages, v + 1))}>Next</button></div>}
    </>}
    <Modal open={Boolean(selectedId)} onClose={() => setSelectedId(null)} title={detail?.full_name || 'Professor details'} subtitle={detail ? [detail.designation, detail.institution].filter(Boolean).join(' · ') : ''}>
      {detailLoading && <LoadingSpinner label="Loading professor profile..."/>}{detailError && <StateBanner type="error">{detailError}</StateBanner>}
      {detail && <div className="detail-stack">
        {detail.department_raw && <div><h4>Department</h4><p>{detail.department_raw}</p></div>}
        {detail.lab_name && <div><h4>Research lab</h4><p>{detail.lab_name}</p></div>}
        {detail.research_areas?.length > 0 && <div><h4>Research domains</h4><div className="chip-row">{detail.research_areas.map((a) => <Badge key={a}>{a}</Badge>)}</div></div>}
        <div className="detail-links">{detail.email && <a className="btn-secondary btn-sm" href={`mailto:${detail.email}`}><Mail size={14}/>{detail.email}</a>}{detail.profile_url && <a className="btn-secondary btn-sm" href={detail.profile_url} target="_blank" rel="noreferrer">Faculty page <ExternalLink size={13}/></a>}{detail.scholar_or_dblp_url && <a className="btn-secondary btn-sm" href={detail.scholar_or_dblp_url} target="_blank" rel="noreferrer">Scholar / DBLP <ExternalLink size={13}/></a>}</div>
      </div>}
    </Modal>
  </div>;
}
