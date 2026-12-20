// Defines API routes for signup, login, Google Sign-In, and fetching the public Google Client ID.
// Mounted under /api in server.js.

const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

router.post('/signup', authController.signup);
router.post('/login', authController.login);
router.get('/config/google-client-id', authController.getGoogleClientId);
router.post('/auth/google', authController.googleAuth);

module.exports = router;
