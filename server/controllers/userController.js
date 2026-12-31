const users = require('../models/userModel');
const { suggestProfile } = require('../services/resumeService');

function getMe(req, res) {
  res.json({ data: req.user });
}

async function updateMe(req, res) {
  res.json({ data: await users.update(req.user.id, req.valid) });
}

// Suggests profile details. Nothing is saved until the user sends them to PATCH /users/me.
async function readMyResume(req, res) {
  res.json({ data: await suggestProfile(req.body) });
}

module.exports = { getMe, updateMe, readMyResume };
