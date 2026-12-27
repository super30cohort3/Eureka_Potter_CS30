const bcrypt = require('bcryptjs');
const users = require('../models/userModel');
const ApiError = require('../utils/ApiError');
const { createToken } = require('./tokenService');

const BCRYPT_ROUNDS = 12;
const UNIQUE_VIOLATION = '23505';
// Compared when the email is unknown, so response time doesn't reveal who has an account.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', BCRYPT_ROUNDS);

async function register({ name, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    const user = await users.create({ name, email, passwordHash, role });
    return { token: createToken(user.id), user };
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) {
      throw new ApiError(409, 'email_taken', 'An account with this email already exists.');
    }
    throw error;
  }
}

async function login({ email, password }) {
  const credentials = await users.findCredentialsByEmail(email);
  const matches = await bcrypt.compare(password, credentials?.password_hash || DUMMY_HASH);
  if (!credentials || !matches) {
    throw new ApiError(401, 'invalid_credentials', 'Incorrect email or password.');
  }
  return { token: createToken(credentials.id), user: await users.findById(credentials.id) };
}

module.exports = { register, login };
