const professors = require('../models/professorModel');
const ApiError = require('../utils/ApiError');

async function list(req, res) {
  const { page, limit } = req.valid;
  const { professors: data, total } = await professors.search(req.valid);
  res.json({ data, page, limit, total });
}

async function getOne(req, res) {
  const professor = await professors.findById(req.params.id);
  if (!professor) throw new ApiError(404, 'professor_not_found', 'No professor with this id.');
  res.json({ data: professor });
}

module.exports = { list, getOne };
