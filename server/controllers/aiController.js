const aiService = require('../services/aiService');

async function chat(req, res) {
  res.json({ data: await aiService.chat(req.valid) });
}

async function roadmap(req, res) {
  res.json({ data: await aiService.createRoadmap(req.user) });
}

async function match(req, res) {
  res.json({ data: await aiService.matchProfessors(req.user, req.valid) });
}

module.exports = { chat, roadmap, match };
