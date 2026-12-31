const { AI_PROFILE_FIELDS } = require('../models/userModel');
const { parseResume } = require('../utils/resumeParser');
const { updateProfile } = require('../utils/schemas');
const { readResume } = require('./resumeText');

// Reads a resume or LinkedIn PDF and suggests profile fields. The file is not stored.
async function suggestProfile(file) {
  const found = parseResume(await readResume(file));
  // The same rules as PATCH /users/me, so every suggestion can be saved as it is.
  const profile = Object.fromEntries(
    Object.entries(found).filter(([field, value]) => updateProfile.safeParse({ [field]: value }).success)
  );
  return { profile, missing: AI_PROFILE_FIELDS.filter((field) => !(field in profile)) };
}

module.exports = { suggestProfile };
