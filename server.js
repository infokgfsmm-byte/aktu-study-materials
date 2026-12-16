'use strict';
const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { db, dataDir } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'aktu-admin-2026';

app.use(express.json({ limit: '200kb' }));
app.use(express.static(path.join(__dirname, 'public')));

/* ---------------- Helpers ---------------- */

function bad(req, res, status, error) {
  return res.status(status).json({ error });
}

/* Minimal valid one-page PDF builder (no external deps) */
function buildPdf(lines) {
  const esc = (s) => String(s)
    .replace(/[^\x20-\x7E]/g, '')       // keep ASCII only
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  let stream = 'BT\n';
  let y = 790;
  lines.forEach((ln, i) => {
    const size = i === 0 ? 18 : (i === 1 ? 13 : 11);
    const font = i < 2 ? 'F2' : 'F1';
    stream += `/${font} ${size} Tf 1 0 0 1 56 ${y} Tm (${esc(ln)}) Tj\n`;
    y -= i === 0 ? 34 : 22;
  });
  stream += 'ET\n';
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => { pdf += `${String(off).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

const slugFile = (s) => s.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

/* ---------------- API: courses / subjects / materials ---------------- */

app.get('/api/courses', (req, res) => {
  const courses = db.prepare(`
    SELECT c.*,
      (SELECT COUNT(*) FROM semesters s WHERE s.course_id = c.id) AS semester_count,
      (SELECT COUNT(*) FROM subjects sub JOIN semesters s2 ON s2.id = sub.semester_id WHERE s2.course_id = c.id) AS subject_count,
      (SELECT COUNT(*) FROM materials m JOIN subjects sub2 ON sub2.id = m.subject_id JOIN semesters s3 ON s3.id = sub2.semester_id WHERE s3.course_id = c.id) AS material_count
    FROM courses c ORDER BY c.id`).all();
  res.json({ courses });
});

app.get('/api/courses/:slug', (req, res) => {
  const course = db.prepare('SELECT * FROM courses WHERE slug = ?').get(req.params.slug);
  if (!course) return bad(req, res, 404, 'Course not found');
  const semesters = db.prepare(`
    SELECT s.id, s.number, s.label,
      (SELECT COUNT(*) FROM subjects sub WHERE sub.semester_id = s.id) AS subject_count
    FROM semesters s WHERE s.course_id = ? ORDER BY s.number`).all(course.id);
  res.json({ course, semesters });
});

app.get('/api/subjects', (req, res) => {
  const { course, sem } = req.query;
  if (!course) return bad(req, res, 400, 'course query param required');
  const courseRow = db.prepare('SELECT * FROM courses WHERE slug = ?').get(course);
  if (!courseRow) return bad(req, res, 404, 'Course not found');
  let sql = `
    SELECT sub.id, sub.code, sub.name, sub.description, sem.number AS sem, sem.label,
      (SELECT COUNT(*) FROM materials m WHERE m.subject_id = sub.id) AS material_count,
      (SELECT COUNT(*) FROM materials m WHERE m.subject_id = sub.id AND m.type = 'PYQ') AS pyq_count
    FROM subjects sub
    JOIN semesters sem ON sem.id = sub.semester_id
    WHERE sem.course_id = ?`;
  const params = [courseRow.id];
  if (sem) { sql += ' AND sem.number = ?'; params.push(Number(sem)); }
  sql += ' ORDER BY sem.number, sub.code';
  const subjects = db.prepare(sql).all(...params);
  const semesters = db.prepare(`
    SELECT s.number, s.label, (SELECT COUNT(*) FROM subjects sub WHERE sub.semester_id = s.id) AS subject_count
    FROM semesters s WHERE s.course_id = ? ORDER BY s.number`).all(courseRow.id);
  res.json({ course: courseRow, semesters, subjects });
});

app.get('/api/subjects/:id', (req, res) => {
  const subject = db.prepare(`
    SELECT sub.*, sem.number AS sem, sem.label, c.slug AS course_slug, c.name AS course_name, c.short AS course_short
    FROM subjects sub
    JOIN semesters sem ON sem.id = sub.semester_id
    JOIN courses c ON c.id = sem.course_id
    WHERE sub.id = ?`).get(req.params.id);
  if (!subject) return bad(req, res, 404, 'Subject not found');
  const materials = db.prepare('SELECT * FROM materials WHERE subject_id = ? ORDER BY id').all(subject.id);
  const siblings = db.prepare(`
    SELECT sub.id, sub.code, sub.name FROM subjects sub
    WHERE sub.semester_id = ? AND sub.id != ? ORDER BY sub.code`).all(subject.semester_id, subject.id);
  res.json({ subject, materials, siblings });
});

app.get('/api/materials/:id/download', (req, res) => {
  const m = db.prepare(`
    SELECT m.*, sub.code, sub.name AS subject_name, c.short AS course_short, sem.number AS sem
    FROM materials m
    JOIN subjects sub ON sub.id = m.subject_id
    JOIN semesters sem ON sem.id = sub.semester_id
    JOIN courses c ON c.id = sem.course_id
    WHERE m.id = ?`).get(req.params.id);
  if (!m) return bad(req, res, 404, 'Material not found');
  db.prepare('UPDATE materials SET downloads = downloads + 1 WHERE id = ?').run(m.id);

  /* Agar admin ne asli file upload ki hai → wahi file do */
  if (m.file_path) {
    const abs = path.join(__dirname, m.file_path);
    if (fs.existsSync(abs)) {
      return res.download(abs, m.file_name || path.basename(abs));
    }
  }
  const pdf = buildPdf([
    `${m.code} - ${m.subject_name}`,
    `${m.course_short} | Semester ${m.sem} | ${m.type}`,
    m.title,
    '',
    `Academic Session: ${m.year || '2025-26'}`,
    `File size (demo): ${m.size || '-'}`,
    '',
    'This is a demo PDF generated by the AKTU Study Materials portal.',
    'Replace it with your actual study material PDF in production.',
    '',
    'For educational use only. Not affiliated with AKTU, Lucknow.'
  ]);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${slugFile(m.code + '-' + m.type)}.pdf"`);
  res.send(pdf);
});

/* ---------------- API: search / stats / updates / tools ---------------- */

const SEARCH_ALIASES = {
  dbms: 'Database Management', ds: 'Data Structures', dsa: 'Data Structures', oop: 'Object Oriented',
  oops: 'Object Oriented', os: 'Operating System', cn: 'Computer Network', toc: 'Theory of Computation',
  ml: 'Machine Learning', ai: 'Artificial Intelligence', se: 'Software Engineering', coa: 'Computer Organisation',
  maths: 'Mathematics', math: 'Mathematics', phy: 'Physics', chem: 'Chemistry', java: 'Java', py: 'Python',
  dsa: 'Data Structures', cgpa: 'SGPA', sgpa: 'SGPA', pharm: 'Pharmaceutics', mech: 'Mechanics'
};

app.get('/api/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ results: [] });
  const terms = [q];
  const alias = SEARCH_ALIASES[q.toLowerCase()];
  if (alias && alias.toLowerCase() !== q.toLowerCase()) terms.push(alias);
  const conds = terms.map(() => '(sub.name LIKE ? OR sub.code LIKE ?)').join(' OR ');
  const params = terms.flatMap((t) => [`%${t}%`, `%${t}%`]);
  const results = db.prepare(`
    SELECT sub.id, sub.code, sub.name, sem.number AS sem, c.slug AS course_slug, c.short AS course_short,
      (SELECT COUNT(*) FROM materials m WHERE m.subject_id = sub.id) AS material_count
    FROM subjects sub
    JOIN semesters sem ON sem.id = sub.semester_id
    JOIN courses c ON c.id = sem.course_id
    WHERE ${conds}
    ORDER BY sub.code LIMIT 8`).all(...params);
  res.json({ results });
});

app.get('/api/stats', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM stats').all();
  const stats = {};
  for (const r of rows) stats[r.key] = r.value;
  const downloads = db.prepare('SELECT COALESCE(SUM(downloads), 0) s FROM materials').get().s;
  res.json({ stats: { ...stats, downloads } });
});

app.get('/api/updates', (req, res) => {
  const updates = db.prepare('SELECT * FROM updates ORDER BY date DESC').all();
  res.json({ updates });
});

app.get('/api/tools', (req, res) => {
  const tools = db.prepare('SELECT * FROM tools ORDER BY id').all();
  res.json({ tools });
});

/* ---------------- API: SGPA calculation (server-side) ---------------- */

const GRADE_POINTS = { 'O': 10, 'A+': 9, 'A': 8, 'B+': 7, 'B': 6, 'C': 5, 'P': 4, 'F': 0 };

app.post('/api/sgpa', (req, res) => {
  const { subjects } = req.body || {};
  if (!Array.isArray(subjects) || subjects.length === 0) {
    return bad(req, res, 400, 'subjects array required: [{grade, credit}]');
  }
  let totalCredits = 0, totalPoints = 0, failed = 0;
  for (const s of subjects) {
    const grade = String(s.grade || '').toUpperCase().trim();
    const credit = Number(s.credit);
    if (!(grade in GRADE_POINTS)) return bad(req, res, 400, `Invalid grade: ${grade}. Use O, A+, A, B+, B, C, P or F`);
    if (!Number.isFinite(credit) || credit <= 0 || credit > 10) return bad(req, res, 400, 'Credit must be between 1 and 10');
    const gp = GRADE_POINTS[grade];
    if (gp === 0) failed++;
    totalCredits += credit;
    totalPoints += gp * credit;
  }
  const sgpa = totalCredits ? Number((totalPoints / totalCredits).toFixed(2)) : 0;
  const percentage = Number((sgpa * 9.5).toFixed(2)); // common SGPA → % approximation
  res.json({
    sgpa, percentage, totalCredits,
    failed,
    remark: failed ? 'Backlog — clear the failed subject(s) first' :
      sgpa >= 9 ? 'Outstanding 🎉' : sgpa >= 8 ? 'Excellent' : sgpa >= 7 ? 'Very Good' : sgpa >= 6 ? 'Good' : sgpa >= 5 ? 'Average' : 'Needs Improvement'
  });
});

/* ---------------- API: contact / admin ---------------- */

app.post('/api/contact', (req, res) => {
  const { name, email, message } = req.body || {};
  if (!name || !email || !message) return bad(req, res, 400, 'name, email and message are required');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(req, res, 400, 'Invalid email address');
  if (String(message).trim().length < 5) return bad(req, res, 400, 'Message too short');
  const info = db.prepare('INSERT INTO messages (name, email, message) VALUES (?, ?, ?)')
    .run(String(name).trim().slice(0, 80), String(email).trim().toLowerCase().slice(0, 120), String(message).trim().slice(0, 2000));
  res.status(201).json({ ok: true, id: info.lastInsertRowid, reply: 'Message saved — we usually reply within 24–48 hours.' });
});

app.get('/api/contact', (req, res) => {
  if (req.get('x-admin-token') !== ADMIN_TOKEN) return bad(req, res, 401, 'Unauthorized');
  const messages = db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 200').all();
  res.json({ messages });
});

/* ---------------- Admin panel: auth + file uploads + CRUD ---------------- */

const uploadsDir = path.join(dataDir, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || '.pdf').toLowerCase().replace(/[^a-z0-9.]/g, '');
    const base = path.basename(file.originalname, path.extname(file.originalname))
      .replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'file';
    cb(null, `${Date.now()}-${base}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 60 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const okExt = /\.(pdf|docx?|xlsx?|pptx?|zip|txt)$/i.test(file.originalname);
    const okMime = ['application/pdf', 'application/zip', 'application/x-zip-compressed', 'text/plain',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'].includes(file.mimetype);
    cb(okExt || okMime ? null : new Error('Sirf PDF, DOCX, XLSX, PPTX, ZIP ya TXT files allow hain'), okExt || okMime);
  }
});

function requireAdmin(req, res, next) {
  const token = req.get('x-admin-token') || req.query.token;
  if (token !== ADMIN_TOKEN) return res.status(401).json({ error: 'Unauthorized — admin token required' });
  next();
}

const fileSizeLabel = (bytes) => bytes > 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';

app.post('/api/admin/login', (req, res) => {
  const { token } = req.body || {};
  if (token !== ADMIN_TOKEN) return bad(req, res, 401, 'Galat admin token — dobara try karein');
  res.json({ ok: true, token: ADMIN_TOKEN });
});

app.get('/api/admin/overview', requireAdmin, (req, res) => {
  const g = (q) => db.prepare(q).get().c;
  res.json({
    stats: {
      courses: g('SELECT COUNT(*) c FROM courses'),
      subjects: g('SELECT COUNT(*) c FROM subjects'),
      materials: g('SELECT COUNT(*) c FROM materials'),
      uploaded: g('SELECT COUNT(*) c FROM materials WHERE file_path IS NOT NULL'),
      updates: g('SELECT COUNT(*) c FROM updates'),
      messages: g('SELECT COUNT(*) c FROM messages')
    },
    messages: db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 8').all()
  });
});

/* ----- Materials (files) ----- */
app.get('/api/admin/materials', requireAdmin, (req, res) => {
  const { course, sem, q } = req.query;
  let sql = `
    SELECT m.*, sub.code, sub.name AS subject_name, sem.number AS sem, c.slug AS course_slug, c.short AS course_short
    FROM materials m
    JOIN subjects sub ON sub.id = m.subject_id
    JOIN semesters sem ON sem.id = sub.semester_id
    JOIN courses c ON c.id = sem.course_id WHERE 1=1`;
  const params = [];
  if (course) { sql += ' AND c.slug = ?'; params.push(course); }
  if (sem) { sql += ' AND sem.number = ?'; params.push(Number(sem)); }
  if (q) { sql += ' AND (sub.name LIKE ? OR sub.code LIKE ? OR m.title LIKE ?)'; params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  sql += ' ORDER BY m.id DESC LIMIT 400';
  res.json({ materials: db.prepare(sql).all(...params) });
});

app.post('/api/admin/materials', requireAdmin, upload.single('file'), (req, res) => {
  const { subject_id, type, title, year } = req.body || {};
  const cleanup = () => { if (req.file) fs.unlink(req.file.path, () => {}); };
  const sid = Number(subject_id);
  if (!sid || !db.prepare('SELECT id FROM subjects WHERE id = ?').get(sid)) { cleanup(); return bad(req, res, 400, 'Subject choose karein'); }
  if (!title || !type) { cleanup(); return bad(req, res, 400, 'Title aur type required hain'); }
  const info = db.prepare(`
    INSERT INTO materials (subject_id, type, title, year, size, downloads, file_path, file_name)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?)`).run(
    sid, String(type).slice(0, 30), String(title).trim().slice(0, 200), String(year || '2025-26').slice(0, 20),
    req.file ? fileSizeLabel(req.file.size) : null,
    req.file ? path.relative(__dirname, req.file.path).split(path.sep).join('/') : null,
    req.file ? req.file.originalname : null);
  res.status(201).json({ ok: true, id: info.lastInsertRowid, hasFile: !!req.file });
});

app.put('/api/admin/materials/:id', requireAdmin, upload.single('file'), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM materials WHERE id = ?').get(id);
  if (!row) { if (req.file) fs.unlink(req.file.path, () => {}); return bad(req, res, 404, 'Material nahi mila'); }
  const { type, title, year, subject_id } = req.body || {};
  let filePath = row.file_path, fileName = row.file_name, size = row.size;
  if (req.file) {
    if (row.file_path) fs.unlink(path.join(__dirname, row.file_path), () => {});
    filePath = path.relative(__dirname, req.file.path).split(path.sep).join('/');
    fileName = req.file.originalname;
    size = fileSizeLabel(req.file.size);
  }
  db.prepare('UPDATE materials SET type = ?, title = ?, year = ?, subject_id = ?, file_path = ?, file_name = ?, size = ? WHERE id = ?')
    .run(String(type || row.type).slice(0, 30), String(title || row.title).trim().slice(0, 200),
      String(year || row.year || '').slice(0, 20), Number(subject_id) || row.subject_id,
      filePath, fileName, size, id);
  res.json({ ok: true });
});

app.delete('/api/admin/materials/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM materials WHERE id = ?').get(Number(req.params.id));
  if (!row) return bad(req, res, 404, 'Material nahi mila');
  if (row.file_path) fs.unlink(path.join(__dirname, row.file_path), () => {});
  db.prepare('DELETE FROM materials WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

/* ----- Subjects (naya subject add) ----- */
app.post('/api/admin/subjects', requireAdmin, (req, res) => {
  const { course_slug, sem, code, name } = req.body || {};
  const course = db.prepare('SELECT * FROM courses WHERE slug = ?').get(String(course_slug || ''));
  if (!course) return bad(req, res, 400, 'Course choose karein');
  const semester = db.prepare('SELECT * FROM semesters WHERE course_id = ? AND number = ?').get(course.id, Number(sem));
  if (!semester) return bad(req, res, 400, 'Semester choose karein');
  if (!code || !name) return bad(req, res, 400, 'Code aur name required hain');
  const exists = db.prepare('SELECT id FROM subjects WHERE semester_id = ? AND code = ?').get(semester.id, String(code).trim().toUpperCase());
  if (exists) return bad(req, res, 409, `Subject code ${code} is semester me pehle se hai`);
  const info = db.prepare('INSERT INTO subjects (semester_id, code, name, description) VALUES (?, ?, ?, ?)')
    .run(semester.id, String(code).trim().toUpperCase().slice(0, 20), String(name).trim().slice(0, 150),
      `${String(name).trim()} — unit-wise as per latest AKTU syllabus. Includes theory notes, previous year papers and practical/viva material.`);
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

/* ----- Updates (notices) ----- */
app.get('/api/admin/updates', requireAdmin, (req, res) => {
  res.json({ updates: db.prepare('SELECT * FROM updates ORDER BY date DESC, id DESC').all() });
});

app.post('/api/admin/updates', requireAdmin, (req, res) => {
  const { date, tag, title, body } = req.body || {};
  if (!date || !tag || !title || !body) return bad(req, res, 400, 'date, tag, title aur body required hain');
  const info = db.prepare('INSERT INTO updates (date, tag, title, body) VALUES (?, ?, ?, ?)')
    .run(String(date).slice(0, 20), String(tag).slice(0, 20), String(title).trim().slice(0, 200), String(body).trim().slice(0, 3000));
  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

app.put('/api/admin/updates/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM updates WHERE id = ?').get(Number(req.params.id));
  if (!row) return bad(req, res, 404, 'Update nahi mila');
  const { date, tag, title, body } = req.body || {};
  db.prepare('UPDATE updates SET date = ?, tag = ?, title = ?, body = ? WHERE id = ?')
    .run(String(date || row.date), String(tag || row.tag), String(title || row.title), String(body || row.body), row.id);
  res.json({ ok: true });
});

app.delete('/api/admin/updates/:id', requireAdmin, (req, res) => {
  const info = db.prepare('DELETE FROM updates WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) return bad(req, res, 404, 'Update nahi mila');
  res.json({ ok: true });
});

/* ----- Messages (contact inbox) ----- */
app.get('/api/admin/messages', requireAdmin, (req, res) => {
  res.json({ messages: db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 200').all() });
});

/* ---------------- SPA-ish fallback for HTML pages ---------------- */

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {           // multer / any middleware errors
  res.status(400).json({ error: err.message || 'Bad request' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`AKTU Study Materials portal running → http://0.0.0.0:${PORT}`);
});
