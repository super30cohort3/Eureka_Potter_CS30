const institutions = require('../models/institutionModel');

async function list(_req, res) {
  const data = await institutions.list();
  res.json({ data, total: data.length });
}

module.exports = { list };
