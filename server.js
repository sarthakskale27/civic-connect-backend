/* =========================================================
   SMART CIVIC CONNECT — SIMPLE BACKEND
   Built with: Node.js + Express + SQLite
   Beginner-friendly. One file. No external database server.
   ========================================================= */

const express = require('express');
const cors = require('cors');
const { DatabaseSync } = require('node:sqlite'); // built into Node.js 22+, no install needed
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());           // allows your HTML page to talk to this server
app.use(express.json());   // lets us read JSON sent from the frontend

// ---------- DATABASE SETUP ----------
// This creates a file called civic.db in this folder the first time you run it.
// Uses Node's built-in SQLite — no native compiler / Visual Studio needed.
const db = new DatabaseSync(path.join(__dirname, 'civic.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS issues (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    ward TEXT NOT NULL,
    priority TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    date TEXT NOT NULL,
    assignee TEXT DEFAULT '',
    description TEXT DEFAULT '',
    lat REAL,
    lng REAL
  )
`);

// Helper: generate a tracking ID like SCC-2026-04231
function generateId() {
  const year = new Date().getFullYear();
  const random = Math.floor(10000 + Math.random() * 90000);
  return `SCC-${year}-${random}`;
}

// =================== ROUTES ===================

// Health check — open http://localhost:3000/ in browser to test
app.get('/', (req, res) => {
  res.send('Smart Civic Connect backend is running ✅');
});

// 1) GET all issues (used by Dashboard, Admin panel)
app.get('/api/issues', (req, res) => {
  const issues = db.prepare('SELECT * FROM issues ORDER BY date DESC').all();
  res.json(issues);
});

// 2) GET one issue by tracking ID (used by Track page)
app.get('/api/issues/:id', (req, res) => {
  const issue = db.prepare('SELECT * FROM issues WHERE id = ?').get(req.params.id.toUpperCase());
  if (!issue) return res.status(404).json({ error: 'Tracking ID not found' });
  res.json(issue);
});

// 3) POST a new issue (used by the "Report Issue" form)
app.post('/api/issues', (req, res) => {
  const { title, category, ward, priority, description, lat, lng } = req.body;

  if (!title || !category || !ward) {
    return res.status(400).json({ error: 'title, category and ward are required' });
  }

  const id = generateId();
  const date = new Date().toISOString().slice(0, 10);

  db.prepare(`
    INSERT INTO issues (id, title, category, ward, priority, status, date, assignee, description, lat, lng)
    VALUES (?, ?, ?, ?, ?, 'pending', ?, '', ?, ?, ?)
  `).run(id, title, category, ward, priority || 'medium', date, description || '', lat || null, lng || null);

  res.status(201).json({ id, message: 'Issue submitted successfully' });
});

// 4) PUT update status / assignee (used by the Admin panel's Save button)
app.put('/api/issues/:id', (req, res) => {
  const { status, assignee } = req.body;
  const id = req.params.id.toUpperCase();

  const existing = db.prepare('SELECT * FROM issues WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Issue not found' });

  db.prepare('UPDATE issues SET status = ?, assignee = ? WHERE id = ?')
    .run(status || existing.status, assignee ?? existing.assignee, id);

  res.json({ message: 'Issue updated successfully' });
});

// 5) GET simple stats (used by Dashboard charts)
app.get('/api/stats', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) AS c FROM issues').get().c;
  const resolved = db.prepare("SELECT COUNT(*) AS c FROM issues WHERE status='resolved'").get().c;
  const pending = db.prepare("SELECT COUNT(*) AS c FROM issues WHERE status='pending'").get().c;
  const inProgress = db.prepare("SELECT COUNT(*) AS c FROM issues WHERE status='in-progress'").get().c;
  res.json({ total, resolved, pending, inProgress });
});

// =================== START SERVER ===================
app.listen(PORT, () => {
  console.log(`🚀 Smart Civic Connect backend running at http://localhost:${PORT}`);
});
