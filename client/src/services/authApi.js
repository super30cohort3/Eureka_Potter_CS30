import { apiRequest } from './api.js';

export async function registerUser({ name, email, password, role = 'student' }) {
  const res = await apiRequest('/api/auth/register', {
    method: 'POST',
    auth: false,
    body: { name, email, password, role },
  });
  return res.data;
}

export async function loginUser({ email, password }) {
  const res = await apiRequest('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: { email, password },
  });
  return res.data;
}
