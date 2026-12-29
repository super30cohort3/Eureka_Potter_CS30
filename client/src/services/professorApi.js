import { apiRequest } from './api.js';

export async function listProfessors({ track, institution, q, page = 1, limit = 20 } = {}, signal) {
  const params = new URLSearchParams();
  if (track) params.set('track', track);
  if (institution) params.set('institution', institution);
  if (q) params.set('q', q);
  if (page) params.set('page', String(page));
  if (limit) params.set('limit', String(limit));

  const query = params.toString();
  const res = await apiRequest(`/api/professors${query ? `?${query}` : ''}`, {
    method: 'GET',
    signal,
  });

  return {
    data: Array.isArray(res?.data) ? res.data : [],
    page: res?.page ?? page,
    limit: res?.limit ?? limit,
    total: res?.total ?? 0,
  };
}

export async function getProfessorById(id, signal) {
  const res = await apiRequest(`/api/professors/${encodeURIComponent(id)}`, {
    method: 'GET',
    signal,
  });
  return res.data;
}
