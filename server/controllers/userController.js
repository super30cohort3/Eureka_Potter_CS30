const users = require('../models/userModel');

function getMe(req, res) {
  res.json({ data: req.user });
}

async function updateMe(req, res) {
  res.json({ data: await users.update(req.user.id, req.valid) });
}

module.exports = { getMe, updateMe };
