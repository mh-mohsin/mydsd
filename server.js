
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

// Set MIME types for TSX files to be handled by browser Babel
app.use((req, res, next) => {
  if (req.url.endsWith('.tsx') || req.url.endsWith('.ts')) {
    res.setHeader('Content-Type', 'application/javascript');
  }
  next();
});

// Database credentials from user
const db = mysql.createPool({
  host: 'localhost',
  user: 'dreamsstorie_mydiary',
  password: 'dreamsstorie_mydiary',
  database: 'dreamsstorie_mydiary',
  waitForConnections: true,
  connectionLimit: 10
});

// API Endpoints
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  db.execute('SELECT * FROM users WHERE email = ?', [email], async (err, results) => {
    if (err) return res.status(500).json({ error: "DB Error" });
    if (results.length > 0) {
      const user = results[0];
      const isMatch = await bcrypt.compare(password, user.password);
      if (isMatch) {
        const { password, ...safeUser } = user;
        res.json(safeUser);
      } else res.status(401).json({ message: 'ভুল পাসওয়ার্ড' });
    } else res.status(401).json({ message: 'ইউজার পাওয়া যায়নি' });
  });
});

app.post('/api/register', async (req, res) => {
  const { name, email, role, password, profilePhoto } = req.body;
  const hashedPassword = await bcrypt.hash(password, 10);
  db.execute(
    'INSERT INTO users (name, email, role, password, profilePhoto) VALUES (?, ?, ?, ?, ?)',
    [name, email, role || 'user', hashedPassword, profilePhoto || null],
    (err, results) => {
      if (err) return res.status(400).json({ message: 'নিবন্ধন ব্যর্থ হয়েছে (ইমেইলটি হয়তো ব্যবহৃত)' });
      res.json({ id: results.insertId, name, email, role });
    }
  );
});

app.get('/api/sessions', (req, res) => {
  const { userId } = req.query;
  db.execute('SELECT * FROM sessions WHERE userId = ? ORDER BY date DESC, startTime DESC', [userId], (err, results) => {
    if (err) return res.status(500).json(err);
    res.json(results);
  });
});

app.post('/api/sessions', (req, res) => {
  const { userId, subject, topic, startTime, endTime, studyType, notes } = req.body;
  const durationMinutes = Math.round((new Date(endTime) - new Date(startTime)) / 60000);
  const date = new Date(startTime).toISOString().split('T')[0];
  db.execute(
    'INSERT INTO sessions (userId, subject, topic, startTime, endTime, studyType, notes, durationMinutes, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [userId, subject, topic, startTime, endTime, studyType, notes, durationMinutes, date],
    (err, results) => {
      if (err) return res.status(500).json(err);
      res.json({ id: results.insertId, durationMinutes, date });
    }
  );
});

app.get('/api/users', (req, res) => {
  db.execute('SELECT id, name, email, role, profilePhoto, isBlocked, isVerified, dailyGoalMinutes, createdAt FROM users', (err, results) => {
    if (err) return res.status(500).json(err);
    res.json(results);
  });
});

app.get('/api/admin-stats', (req, res) => {
  db.execute('SELECT COUNT(*) as totalUsers FROM users', (err, uRes) => {
    db.execute('SELECT COUNT(*) as totalSessions, SUM(durationMinutes) as totalMins FROM sessions', (err, sRes) => {
      db.execute('SELECT COUNT(DISTINCT userId) as activeToday FROM sessions WHERE date = CURDATE()', (err, aRes) => {
        res.json({
          totalUsers: uRes[0].totalUsers,
          totalSessions: sRes[0].totalSessions,
          totalHours: Math.floor((sRes[0].totalMins || 0) / 60),
          activeToday: aRes[0].activeToday
        });
      });
    });
  });
});

app.post('/api/update-status', (req, res) => {
  const { userId, isBlocked } = req.body;
  db.execute('UPDATE users SET isBlocked = ? WHERE id = ?', [isBlocked ? 1 : 0, userId], (err) => {
    res.json({ success: true });
  });
});

app.post('/api/toggle-badge', (req, res) => {
  const { userId } = req.body;
  db.execute('UPDATE users SET isVerified = NOT isVerified WHERE id = ?', [userId], (err) => {
    res.json({ success: true });
  });
});

app.post('/api/change-password', async (req, res) => {
  const { userId, newPassword } = req.body;
  const hashedPassword = await bcrypt.hash(newPassword, 10);
  db.execute('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId], (err) => {
    res.json({ success: true });
  });
});

app.post('/api/update-user', (req, res) => {
  const { userId, name, profilePhoto } = req.body;
  if (name && profilePhoto) {
    db.execute('UPDATE users SET name = ?, profilePhoto = ? WHERE id = ?', [name, profilePhoto, userId], () => res.json({ success: true }));
  } else if (name) {
    db.execute('UPDATE users SET name = ? WHERE id = ?', [name, userId], () => res.json({ success: true }));
  } else if (profilePhoto) {
    db.execute('UPDATE users SET profilePhoto = ? WHERE id = ?', [profilePhoto, userId], () => res.json({ success: true }));
  }
});

// Static frontend
app.use(express.static(__dirname));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
