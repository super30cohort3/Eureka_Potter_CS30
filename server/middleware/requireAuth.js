const ApiError = require('../utils/ApiError');
const users = require('../models/userModel');
const { verifyToken } = require('../services/tokenService');

async function requireAuth(req, _res, next) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  const userId = scheme.toLowerCase() === 'bearer' && token ? verifyToken(token) : null;
  // Loading the user also rejects tokens of deleted accounts.
  const user = userId ? await users.findById(userId) : null;
  if (!user) throw new ApiError(401, 'unauthorized', 'Login required.');
  req.user = user;
  next();
}

module.exports = requireAuth;
