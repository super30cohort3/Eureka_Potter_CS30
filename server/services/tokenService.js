const jwt = require('jsonwebtoken');
const { jwtExpiresIn, jwtSecret } = require('../config/env');

const ALGORITHM = 'HS256';

function createToken(userId) {
  return jwt.sign({}, jwtSecret, { algorithm: ALGORITHM, subject: userId, expiresIn: jwtExpiresIn });
}

// Returns the user id, or null if the token is invalid or expired.
function verifyToken(token) {
  try {
    return jwt.verify(token, jwtSecret, { algorithms: [ALGORITHM] }).sub;
  } catch {
    return null;
  }
}

module.exports = { createToken, verifyToken };
