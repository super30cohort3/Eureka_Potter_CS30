import { apiRequest } from './api.js';

export async function getMyProfile(signal) {
  const res = await apiRequest('/api/users/me', { method: 'GET', signal });
  return res.data;
}

export async function updateMyProfile(changes) {
  const res = await apiRequest('/api/users/me', {
    method: 'PATCH',
    body: changes,
  });
  return res.data;
}

export const PROFILE_COMPLETION_FIELDS = [
  'academic_year',
  'course_or_department',
  'technical_skills',
  'previous_projects',
  'research_interests',
  'previous_research_experience',
  'target_goal',
  'target_goal_details',
  'available_time',
];

export function hasRoadmapProfileData(user) {
  if (!user) return false;
  return PROFILE_COMPLETION_FIELDS.some((field) => {
    const val = user[field];
    if (Array.isArray(val)) return val.length > 0;
    return typeof val === 'string' && val.trim().length > 0;
  });
}

export function getProfileCompletionPercent(user) {
  if (!user) return 0;
  const filled = PROFILE_COMPLETION_FIELDS.filter((field) => {
    const val = user[field];
    if (Array.isArray(val)) return val.length > 0;
    return typeof val === 'string' && val.trim().length > 0;
  }).length;
  return Math.round((filled / PROFILE_COMPLETION_FIELDS.length) * 100);
}
