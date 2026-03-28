const express = require('express');
const passport = require('passport');
const bcrypt = require('bcryptjs');
const db = require('../db/database');

const router = express.Router();

// Get current user
router.get('/me', (req, res) => {
  if (req.isAuthenticated()) {
    const { password_hash, ...user } = req.user;
    res.json({ user });
  } else {
    res.json({ user: null });
  }
});

// Email registration
router.post('/register', async (req, res) => {
  const { email, password, username } = req.body;
  if (!email || !password || !username) {
    return res.status(400).json({ error: 'Email, password, and username are required' });
  }

  const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingEmail) return res.status(400).json({ error: 'Email already in use' });

  const existingUsername = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existingUsername) return res.status(400).json({ error: 'Username already taken' });

  const hash = await bcrypt.hash(password, 12);
  const result = db.prepare('INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)').run(email, username, hash);
  const user = db.prepare('SELECT id, email, username, created_at FROM users WHERE id = ?').get(result.lastInsertRowid);

  req.login(user, (err) => {
    if (err) return res.status(500).json({ error: 'Login failed after registration' });
    res.json({ user });
  });
});

// Email login
router.post('/login', (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) return next(err);
    if (!user) return res.status(401).json({ error: info?.message || 'Invalid credentials' });
    req.login(user, (err) => {
      if (err) return next(err);
      const { password_hash, ...safeUser } = user;
      res.json({ user: safeUser });
    });
  })(req, res, next);
});

// Google OAuth
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: `${process.env.CLIENT_URL}/login?error=oauth` }),
  (req, res) => {
    // Check if user needs to set username
    if (!req.user.username) {
      return res.redirect(`${process.env.CLIENT_URL}/setup-username`);
    }
    res.redirect(`${process.env.CLIENT_URL}/dashboard`);
  }
);

// Set username (for OAuth users)
router.post('/set-username', (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ error: 'Not authenticated' });
  const { username } = req.body;
  if (!username) return res.status(400).json({ error: 'Username is required' });

  const existing = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(username, req.user.id);
  if (existing) return res.status(400).json({ error: 'Username already taken' });

  db.prepare('UPDATE users SET username = ? WHERE id = ?').run(username, req.user.id);
  req.user.username = username;
  res.json({ success: true, username });
});

// Logout
router.post('/logout', (req, res) => {
  req.logout((err) => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.json({ success: true });
  });
});

module.exports = router;
