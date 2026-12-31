const { raw, Router } = require('express');
const ai = require('../controllers/aiController');
const auth = require('../controllers/authController');
const institutions = require('../controllers/institutionController');
const professors = require('../controllers/professorController');
const users = require('../controllers/userController');
const { aiLimiter, authLimiter, resumeLimiter } = require('../middleware/rateLimits');
const requireAuth = require('../middleware/requireAuth');
const validate = require('../middleware/validate');
const schemas = require('../utils/schemas');

const router = Router();

router.post('/auth/register', authLimiter, validate(schemas.register), auth.register);
router.post('/auth/login', authLimiter, validate(schemas.login), auth.login);

router.get('/users/me', requireAuth, users.getMe);
router.patch('/users/me', requireAuth, validate(schemas.updateProfile), users.updateMe);
// The file itself is the request body, whatever type the browser gives it.
router.post('/users/me/resume', requireAuth, resumeLimiter, raw({ type: () => true, limit: '5mb' }), users.readMyResume);

router.get('/professors', requireAuth, validate(schemas.listProfessors, 'query'), professors.list);
router.get('/professors/:id', requireAuth, professors.getOne);

router.get('/institutions', requireAuth, institutions.list);

router.post('/ai/chat', requireAuth, validate(schemas.chat), aiLimiter, ai.chat);
router.post('/ai/match', requireAuth, validate(schemas.match), aiLimiter, ai.match);

module.exports = router;
