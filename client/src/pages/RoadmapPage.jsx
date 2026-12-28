import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  FolderKanban,
  Lightbulb,
  Route as RouteIcon,
  Sparkles,
  Target,
  User,
} from 'lucide-react';
import { Badge, EmptyState, LoadingSpinner, PageHeader, StateBanner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { generateResearchRoadmap } from '../services/aiApi.js';
import { getFriendlyErrorMessage } from '../services/api.js';
import { hasRoadmapProfileData } from '../services/userApi.js';

const PRIORITY_TONE = {
  high: 'pink',
  medium: 'peach',
  low: 'mint',
};

const DIFFICULTY_TONE = {
  beginner: 'mint',
  intermediate: 'aqua',
  advanced: 'lavender',
};

export function RoadmapPage() {
  const { user } = useAuth();
  const [roadmapData, setRoadmapData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [completedKeys, setCompletedKeys] = useState(() => {
    try {
      const saved = window.localStorage.getItem('eureka_roadmap_completed');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const profileReady = hasRoadmapProfileData(user);

  const toggleMilestone = (key) => {
    setCompletedKeys((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem('eureka_roadmap_completed', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleGenerate = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await generateResearchRoadmap();
      if (!data || typeof data !== 'object') {
        throw new Error('The AI service returned an empty roadmap.');
      }
      setRoadmapData(data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const milestoneStats = useMemo(() => {
    const phases = Array.isArray(roadmapData?.roadmap) ? roadmapData.roadmap : [];
    let total = 0;
    let done = 0;
    phases.forEach((phase, pIdx) => {
      const items = Array.isArray(phase?.milestones) ? phase.milestones : [];
      items.forEach((_, mIdx) => {
        total += 1;
        if (completedKeys[`${pIdx}-${mIdx}`]) done += 1;
      });
    });
    return { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [roadmapData, completedKeys]);

  return (
    <div className="page-stack">
      <PageHeader
        kicker="AI intelligence"
        title="Research Roadmap"
        description="A personalized, phased roadmap built directly from your saved EUREKA profile."
        badge={
          roadmapData?.model ? (
            <Badge tone="mint">Model: {roadmapData.model}</Badge>
          ) : (
            <Badge tone="aqua">POST /api/ai/roadmap</Badge>
          )
        }
        actions={
          <div className="btn-group">
            <Link to="/profile" className="btn-secondary">
              <User size={15} /> Edit profile
            </Link>
            <button type="button" className="btn-primary" onClick={handleGenerate} disabled={loading}>
              {loading ? (
                <LoadingSpinner inline label="Generating..." />
              ) : (
                <>
                  <Sparkles size={15} /> {roadmapData ? 'Regenerate roadmap' : 'Generate roadmap'}
                </>
              )}
            </button>
          </div>
        }
      />

      {!profileReady && (
        <StateBanner
          type="info"
          title="Profile incomplete"
          action={
            <Link to="/profile" className="btn-secondary btn-sm">
              Complete your profile
            </Link>
          }
        >
          Add at least one detail (academic year, department, skills, projects, interests,
          experience, goal, or weekly time) before generating a roadmap.
        </StateBanner>
      )}

      {error && (
        <StateBanner type="error" title="Could not generate roadmap" onDismiss={() => setError('')}>
          {error}
        </StateBanner>
      )}

      {loading && !roadmapData && (
        <div className="surface-card loading-panel">
          <LoadingSpinner label="Analyzing your profile and building your personalized roadmap..." />
        </div>
      )}

      {!loading && !roadmapData && (
        <EmptyState
          icon={RouteIcon}
          title="Your personalized roadmap awaits"
          description="Click Generate roadmap to request a structured plan from your saved profile via POST /api/ai/roadmap."
          action={
            <button type="button" className="btn-primary" onClick={handleGenerate} disabled={loading}>
              <Sparkles size={16} /> Generate roadmap
            </button>
          }
        />
      )}

      {roadmapData && (
        <div className="roadmap-content">
          {/* Summary & Assessment */}
          <div className="two-col-grid">
            <section className="surface-card">
              <div className="card-head">
                <Target size={18} />
                <h2>Profile summary</h2>
              </div>
              <p className="body-copy">{roadmapData.profile_summary}</p>
              {roadmapData.current_assessment && (
                <div className="assessment-box">
                  <div className="assessment-box__top">
                    <span>Assessed level</span>
                    <Badge tone="lavender">{roadmapData.current_assessment.level}</Badge>
                  </div>
                  <p>{roadmapData.current_assessment.experience_summary}</p>
                  {roadmapData.current_assessment.strengths?.length > 0 && (
                    <div className="chip-row">
                      {roadmapData.current_assessment.strengths.map((s) => (
                        <Badge key={s} tone="mint">{s}</Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="surface-card">
              <div className="card-head">
                <CheckCircle2 size={18} />
                <h2>Milestone progress</h2>
              </div>
              <div className="milestone-progress">
                <div className="milestone-progress__numbers">
                  <strong>{milestoneStats.percent}%</strong>
                  <span>
                    {milestoneStats.done} of {milestoneStats.total} milestones completed
                  </span>
                </div>
                <div className="progress-bar progress-bar--lg">
                  <div className="progress-bar__fill" style={{ width: `${milestoneStats.percent}%` }} />
                </div>
                <small className="field-hint">
                  Progress checkboxes are saved locally in your browser.
                </small>
              </div>

              {roadmapData.information_gaps?.length > 0 && (
                <div className="info-gaps">
                  <h3>Information gaps to fill in your profile</h3>
                  <ul>
                    {roadmapData.information_gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>

          {/* Timeline Phases */}
          {roadmapData.roadmap?.length > 0 && (
            <section className="section-block">
              <div className="section-block__head">
                <h2>Phased Timeline</h2>
                <p>Click any milestone to mark it completed or upcoming.</p>
              </div>
              <div className="timeline">
                {roadmapData.roadmap.map((phase, pIdx) => {
                  const items = Array.isArray(phase.milestones) ? phase.milestones : [];
                  const doneCount = items.filter((_, mIdx) => completedKeys[`${pIdx}-${mIdx}`]).length;
                  const allDone = items.length > 0 && doneCount === items.length;

                  return (
                    <article
                      key={`${phase.title}-${pIdx}`}
                      className={`timeline-card ${allDone ? 'is-complete' : ''}`}
                    >
                      <div className="timeline-marker">
                        <span>{String(pIdx + 1).padStart(2, '0')}</span>
                      </div>
                      <div className="timeline-card__body">
                        <div className="timeline-card__head">
                          <div>
                            <h3>{phase.title}</h3>
                            <p className="timeline-focus">{phase.focus}</p>
                          </div>
                          <div className="chip-row">
                            <Badge tone="aqua">
                              <Clock size={12} /> {phase.duration}
                            </Badge>
                            <Badge tone="peach">{phase.weekly_workload}</Badge>
                            <Badge tone={allDone ? 'mint' : 'neutral'}>
                              {doneCount}/{items.length} done
                            </Badge>
                          </div>
                        </div>

                        <ul className="milestone-list">
                          {items.map((milestone, mIdx) => {
                            const key = `${pIdx}-${mIdx}`;
                            const checked = Boolean(completedKeys[key]);
                            return (
                              <li key={key}>
                                <button
                                  type="button"
                                  className={`milestone-item ${checked ? 'is-done' : ''}`}
                                  onClick={() => toggleMilestone(key)}
                                >
                                  {checked ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                                  <span>{milestone}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Goal Recommendations */}
          {roadmapData.goal_recommendations && (
            <section className="surface-card">
              <div className="card-head">
                <Target size={18} />
                <h2>Goal recommendations</h2>
                <Badge tone="lavender">{roadmapData.goal_recommendations.target_goal}</Badge>
              </div>
              <p className="body-copy">{roadmapData.goal_recommendations.summary}</p>
              {roadmapData.goal_recommendations.recommended_steps?.length > 0 && (
                <ol className="numbered-list">
                  {roadmapData.goal_recommendations.recommended_steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              )}
            </section>
          )}

          {/* Skill Gaps */}
          {roadmapData.skill_gaps?.length > 0 && (
            <section className="section-block">
              <div className="section-block__head">
                <h2>Skill gaps to close</h2>
              </div>
              <div className="card-grid-3">
                {roadmapData.skill_gaps.map((gap) => (
                  <article key={gap.skill} className="surface-card compact-card">
                    <div className="compact-card__top">
                      <h3>{gap.skill}</h3>
                      <Badge tone={PRIORITY_TONE[gap.priority] || 'neutral'}>{gap.priority}</Badge>
                    </div>
                    <p>{gap.why_it_matters}</p>
                    <small className="card-note">
                      <strong>How to close:</strong> {gap.how_to_close}
                    </small>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Suggested Domains */}
          {roadmapData.suggested_domains?.length > 0 && (
            <section className="section-block">
              <div className="section-block__head">
                <h2>Suggested domains</h2>
              </div>
              <div className="card-grid-3">
                {roadmapData.suggested_domains.map((domain) => (
                  <article key={domain.name} className="surface-card compact-card">
                    <div className="compact-card__top">
                      <Compass size={17} />
                      <h3>{domain.name}</h3>
                    </div>
                    <p>{domain.fit_reason}</p>
                    <small className="card-note">
                      <strong>Example focus:</strong> {domain.example_focus}
                    </small>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Recommended Topics */}
          {roadmapData.recommended_topics?.length > 0 && (
            <section className="section-block">
              <div className="section-block__head">
                <h2>Recommended topics</h2>
              </div>
              <div className="card-grid-2">
                {roadmapData.recommended_topics.map((topic) => (
                  <article key={topic.title} className="surface-card compact-card">
                    <div className="compact-card__top">
                      <Lightbulb size={17} />
                      <Badge tone={DIFFICULTY_TONE[topic.difficulty] || 'neutral'}>{topic.difficulty}</Badge>
                    </div>
                    <h3>{topic.title}</h3>
                    <span className="mono-tag">{topic.domain}</span>
                    <p>{topic.description}</p>
                    <div className="question-box">
                      <strong>Research question:</strong> {topic.research_question}
                    </div>
                    {topic.key_concepts?.length > 0 && (
                      <div className="chip-row">
                        {topic.key_concepts.map((c) => (
                          <Badge key={c} tone="neutral">{c}</Badge>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Learning Resources & Practical Projects */}
          <div className="two-col-grid">
            {roadmapData.learning_resources?.length > 0 && (
              <section className="section-block">
                <div className="section-block__head">
                  <h2><BookOpen size={18} /> Learning resources</h2>
                </div>
                <div className="stack-list">
                  {roadmapData.learning_resources.map((res) => (
                    <article key={res.title} className="surface-card compact-card">
                      <div className="compact-card__top">
                        <h3>{res.title}</h3>
                        <Badge tone={res.reference_type === 'established_resource' ? 'mint' : 'lemon'}>
                          {res.reference_type === 'established_resource' ? 'Resource' : 'Search'}
                        </Badge>
                      </div>
                      <p>{res.description}</p>
                      <small className="card-note"><strong>Why useful:</strong> {res.why_useful}</small>
                      <small className="card-note"><strong>How to find:</strong> {res.how_to_find}</small>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {roadmapData.practical_projects?.length > 0 && (
              <section className="section-block">
                <div className="section-block__head">
                  <h2><FolderKanban size={18} /> Practical projects</h2>
                </div>
                <div className="stack-list">
                  {roadmapData.practical_projects.map((proj) => (
                    <article key={proj.title} className="surface-card compact-card">
                      <h3>{proj.title}</h3>
                      <p>{proj.description}</p>
                      <small className="card-note"><strong>Outcome:</strong> {proj.expected_outcome}</small>
                      {proj.skills_practiced?.length > 0 && (
                        <div className="chip-row">
                          {proj.skills_practiced.map((skill) => (
                            <Badge key={skill} tone="aqua">{skill}</Badge>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>

          {roadmapData.advisory_note && (
            <StateBanner type="info" title="Advisory note">
              {roadmapData.advisory_note}
            </StateBanner>
          )}
        </div>
      )}
    </div>
  );
}
