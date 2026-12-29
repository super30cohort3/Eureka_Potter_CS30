import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Route as RouteIcon, Save, Sparkles } from 'lucide-react';
import { Badge, LoadingSpinner, PageHeader, StateBanner, TagInput } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getFriendlyErrorMessage } from '../services/api.js';
import { getProfileCompletionPercent } from '../services/userApi.js';

const GOAL_OPTIONS = [
  { value: '', label: 'Select a target goal' },
  { value: 'publish_paper', label: 'Publish a paper' },
  { value: 'research_internship', label: 'Research internship' },
  { value: 'professor_collaboration', label: 'Professor collaboration' },
  { value: 'graduate_study', label: 'Graduate study' },
  { value: 'other', label: 'Other' },
];

function profileToForm(user) {
  return {
    name: user?.name || '',
    academic_year: user?.academic_year || '',
    course_or_department: user?.course_or_department || '',
    technical_skills: Array.isArray(user?.technical_skills) ? user.technical_skills : [],
    previous_projects: Array.isArray(user?.previous_projects) ? user.previous_projects : [],
    research_interests: Array.isArray(user?.research_interests) ? user.research_interests : [],
    previous_research_experience: user?.previous_research_experience || '',
    target_goal: user?.target_goal || '',
    target_goal_details: user?.target_goal_details || '',
    available_time: user?.available_time || '',
  };
}

export function ProfilePage() {
  const { user, refreshProfile, updateProfile } = useAuth();
  const [form, setForm] = useState(() => profileToForm(user));
  const [loading, setLoading] = useState(!user);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setForm(profileToForm(user));
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(!user);
    refreshProfile(controller.signal)
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setError(getFriendlyErrorMessage(err));
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [refreshProfile]);

  const setField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (success) setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.name.trim()) {
      setError('Full name is required.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      academic_year: form.academic_year.trim() || null,
      course_or_department: form.course_or_department.trim() || null,
      technical_skills: form.technical_skills,
      previous_projects: form.previous_projects,
      research_interests: form.research_interests,
      previous_research_experience: form.previous_research_experience.trim() || null,
      target_goal: form.target_goal || null,
      target_goal_details: form.target_goal_details.trim() || null,
      available_time: form.available_time.trim() || null,
    };

    setSaving(true);
    try {
      await updateProfile(payload);
      setSuccess('Your profile has been saved.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const completion = getProfileCompletionPercent(user);

  return (
    <div className="page-stack">
      <PageHeader
        kicker="Research identity"
        title="Your Profile"
        description="Keep your profile updated so the Research Roadmap and Smart Matching reflect your background accurately."
        badge={<Badge tone="mint">{completion}% complete</Badge>}
        actions={
          <div className="btn-group">
            <Link to="/ai/roadmap" className="btn-secondary">
              <RouteIcon size={15} /> Roadmap
            </Link>
            <Link to="/ai/match" className="btn-secondary">
              <Sparkles size={15} /> Match
            </Link>
          </div>
        }
      />

      {error && (
        <StateBanner type="error" onDismiss={() => setError('')}>
          {error}
        </StateBanner>
      )}
      {success && (
        <StateBanner type="success" onDismiss={() => setSuccess('')}>
          {success}
        </StateBanner>
      )}

      {loading ? (
        <LoadingSpinner label="Loading your profile..." />
      ) : (
        <form className="surface-card profile-form" onSubmit={handleSubmit}>
          <div className="profile-section">
            <div className="profile-section__head">
              <h2>Account details</h2>
              <p>Email and role are locked after registration.</p>
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="prof-name">Full name</label>
                <input
                  id="prof-name"
                  type="text"
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="prof-email">Email</label>
                <input id="prof-email" type="email" value={user?.email || ''} disabled />
              </div>
              <div className="form-field">
                <label htmlFor="prof-role">Role</label>
                <input id="prof-role" type="text" value={user?.role || ''} disabled />
              </div>
              <div className="form-field">
                <label htmlFor="prof-year">Academic year</label>
                <input
                  id="prof-year"
                  type="text"
                  maxLength={100}
                  placeholder="e.g. 2nd year, M.Tech, PhD"
                  value={form.academic_year}
                  onChange={(e) => setField('academic_year', e.target.value)}
                />
              </div>
              <div className="form-field form-field--full">
                <label htmlFor="prof-dept">Course or department</label>
                <input
                  id="prof-dept"
                  type="text"
                  maxLength={200}
                  placeholder="e.g. B.Tech CSE"
                  value={form.course_or_department}
                  onChange={(e) => setField('course_or_department', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="profile-section">
            <div className="profile-section__head">
              <h2>Skills &amp; research background</h2>
              <p>Used directly by the AI Roadmap generator and professor matching.</p>
            </div>
            <div className="form-grid">
              <div className="form-field form-field--full">
                <label htmlFor="prof-interests">Research interests</label>
                <TagInput
                  id="prof-interests"
                  values={form.research_interests}
                  onChange={(vals) => setField('research_interests', vals)}
                  placeholder="e.g. Computer vision, NLP, Distributed systems"
                  maxItems={30}
                  maxLength={200}
                />
              </div>

              <div className="form-field form-field--full">
                <label htmlFor="prof-skills">Technical skills</label>
                <TagInput
                  id="prof-skills"
                  values={form.technical_skills}
                  onChange={(vals) => setField('technical_skills', vals)}
                  placeholder="e.g. Python, PyTorch, C++"
                  maxItems={50}
                  maxLength={100}
                />
              </div>

              <div className="form-field form-field--full">
                <label htmlFor="prof-projects">Previous projects</label>
                <TagInput
                  id="prof-projects"
                  values={form.previous_projects}
                  onChange={(vals) => setField('previous_projects', vals)}
                  placeholder="e.g. Image classifier using CNNs"
                  maxItems={30}
                  maxLength={1000}
                />
              </div>

              <div className="form-field form-field--full">
                <label htmlFor="prof-exp">Previous research experience</label>
                <textarea
                  id="prof-exp"
                  rows={4}
                  maxLength={3000}
                  placeholder="Describe any lab work, literature reviews, publications, or internships..."
                  value={form.previous_research_experience}
                  onChange={(e) => setField('previous_research_experience', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="profile-section">
            <div className="profile-section__head">
              <h2>Goals &amp; availability</h2>
              <p>Helps tailor pacing and milestone recommendations.</p>
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="prof-goal">Target goal</label>
                <select
                  id="prof-goal"
                  value={form.target_goal}
                  onChange={(e) => setField('target_goal', e.target.value)}
                >
                  {GOAL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="prof-time">Available time</label>
                <input
                  id="prof-time"
                  type="text"
                  maxLength={300}
                  placeholder="e.g. 8 hours a week"
                  value={form.available_time}
                  onChange={(e) => setField('available_time', e.target.value)}
                />
              </div>
              <div className="form-field form-field--full">
                <label htmlFor="prof-goal-details">Target goal details</label>
                <textarea
                  id="prof-goal-details"
                  rows={3}
                  maxLength={1000}
                  placeholder="Share deadlines, target venues, or what you hope to build..."
                  value={form.target_goal_details}
                  onChange={(e) => setField('target_goal_details', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="profile-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setError('');
                setSuccess('');
                setForm(profileToForm(user));
              }}
              disabled={saving}
            >
              <RefreshCw size={15} /> Reset changes
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? (
                <LoadingSpinner inline label="Saving..." />
              ) : (
                <>
                  <Save size={15} /> Save profile
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
