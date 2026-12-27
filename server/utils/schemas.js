const { z } = require('zod');

const ROLES = ['student', 'researcher', 'professor'];
const TRACKS = ['CSE', 'AI_ML', 'ECE_EE'];
const GOALS = ['publish_paper', 'research_internship', 'professor_collaboration', 'graduate_study', 'other'];

// Postgres text cannot hold a NUL character, so reject it here instead of failing in SQL.
const text = (max) =>
  z.string().trim().max(max).refine((value) => !value.includes('\0'), 'Contains an invalid character');
const requiredText = (max) => text(max).pipe(z.string().min(1, 'Must not be blank'));
// null or a blank string clears the field.
const optionalText = (max) => text(max).nullable().transform((value) => value || null).optional();

// Drops blanks and case-insensitive duplicates, as the AI service does.
const textList = (maxItems, maxLength) =>
  z
    .array(text(maxLength))
    .max(maxItems)
    .transform((items) => {
      const unique = new Map();
      for (const item of items) {
        const key = item.toLowerCase();
        if (item && !unique.has(key)) unique.set(key, item);
      }
      return [...unique.values()];
    })
    .optional();

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

const register = z.strictObject({
  name: requiredText(120),
  email,
  // bcrypt ignores everything after 72 bytes.
  password: z
    .string()
    .min(8)
    .refine((value) => Buffer.byteLength(value) <= 72, 'Must be at most 72 bytes'),
  role: z.enum(ROLES).default('student'),
});

const login = z.strictObject({ email, password: z.string().min(1).max(200) });

// Limits match RoadmapRequest in ai-service/roadmap/schemas.py.
const updateProfile = z
  .strictObject({
    name: requiredText(120).optional(),
    academic_year: optionalText(100),
    course_or_department: optionalText(200),
    technical_skills: textList(50, 100),
    previous_projects: textList(30, 1000),
    research_interests: textList(30, 200),
    previous_research_experience: optionalText(3000),
    target_goal: z.enum(GOALS).nullable().optional(),
    target_goal_details: optionalText(1000),
    available_time: optionalText(300),
  })
  .refine((changes) => Object.keys(changes).length > 0, 'Send at least one field to update');

const professorFilters = {
  track: z.enum(TRACKS).optional(),
  institution: requiredText(50).optional(),
  q: requiredText(100).optional(),
};

const listProfessors = z.object({
  ...professorFilters,
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const chat = z.strictObject({
  message: requiredText(4000),
  history: z
    .array(z.strictObject({ role: z.enum(['user', 'assistant']), text: requiredText(4000) }))
    .max(50)
    .default([]),
});

const match = z.strictObject({
  ...professorFilters,
  limit: z.number().int().min(1).max(50).default(30),
});

module.exports = { register, login, updateProfile, listProfessors, chat, match };
