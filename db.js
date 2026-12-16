'use strict';
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data'); // DATA_DIR = persistent disk path (Render/VPS)
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, 'aktu.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  short TEXT NOT NULL,
  icon TEXT,
  semesters INTEGER NOT NULL,
  tagline TEXT,
  description TEXT,
  branches TEXT
);
CREATE TABLE IF NOT EXISTS semesters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id),
  number INTEGER NOT NULL,
  label TEXT NOT NULL,
  UNIQUE(course_id, number)
);
CREATE TABLE IF NOT EXISTS subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  semester_id INTEGER NOT NULL REFERENCES semesters(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT
);
CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL REFERENCES subjects(id),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  year TEXT,
  size TEXT,
  downloads INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS updates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  tag TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tools (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  icon TEXT,
  description TEXT,
  url TEXT,
  status TEXT DEFAULT 'ready'
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now', 'localtime'))
);
CREATE TABLE IF NOT EXISTS stats (
  key TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
`;

/* ---------------- Seed data ---------------- */

const COURSES = [
  {
    slug: 'btech', name: 'B.Tech Engineering Hub', short: 'B.Tech', icon: '⚙️',
    semesters: 8, branches: 'CSE, IT, ECE, ME, CE & EE',
    tagline: '8 Semesters · CSE, IT, ECE, ME, CE & EE',
    description: 'Unit-wise notes, Quantum summaries, lab manuals & 5-year KCS/KME/KEC papers.',
    subjects: {
      1: [['KAS101', 'Engineering Mathematics-I'], ['KAS103', 'Engineering Physics'], ['KAS105', 'Engineering Chemistry'], ['KES101', 'Basic Electrical Engineering'], ['KES103', 'Engineering Mechanics']],
      2: [['KAS201', 'Engineering Mathematics-II'], ['KAS203', 'Communication Skills'], ['KES201', 'Basic Electronics Engineering'], ['KES203', 'Programming for Problem Solving']],
      3: [['KCS301', 'Data Structures'], ['KCS303', 'Object Oriented Programming (C++)'], ['KAS301', 'Engineering Mathematics-III'], ['KAS303', 'Discrete Mathematics']],
      4: [['KCS401', 'Database Management Systems'], ['KCS403', 'Computer Organisation & Architecture'], ['KCS405', 'Software Engineering'], ['KAS401', 'Probability, Statistics & Numerical Methods']],
      5: [['KCS501', 'Operating Systems'], ['KCS503', 'Computer Networks'], ['KCS505', 'Design & Analysis of Algorithms'], ['KCS507', 'Artificial Intelligence']],
      6: [['KCS601', 'Compiler Design'], ['KCS603', 'Cloud Computing'], ['KCS605', 'Machine Learning'], ['KCS607', 'Information Security']],
      7: [['KCS701', 'Big Data Analytics'], ['KCS703', 'Deep Learning'], ['KCS705', 'Internet of Things'], ['KCS707', 'DevOps & Software Deployment']],
      8: [['KCS801', 'Major Project (Part-II)'], ['KCS803', 'Seminar & Technical Communication'], ['KCS805', 'Professional Ethics & IPR'], ['KCS807', 'Summer Internship Report']]
    }
  },
  {
    slug: 'bca', name: 'BCA Applications Hub', short: 'BCA', icon: '💻',
    semesters: 6, branches: 'Coding & Web Tech',
    tagline: '6 Semesters · Coding & Web Tech',
    description: 'C++, Java, Python, DBMS, Web Tech notes & practical lab programs.',
    subjects: {
      1: [['BCS101', 'Introduction to Information Technology'], ['BCS103', 'Programming in C'], ['BCS105', 'Computer Organisation'], ['BCS107', 'Applied Mathematics-I']],
      2: [['BCS201', 'Programming in Java'], ['BCS203', 'Data Structures using C'], ['BCS205', 'Applied Mathematics-II'], ['BCS207', 'Digital Electronics']],
      3: [['BCS301', 'Database Management Systems'], ['BCS303', 'Operating Systems'], ['BCS305', 'Python Programming'], ['BCS307', 'Computer Networks']],
      4: [['BCS401', 'Web Technologies (HTML/CSS/JS)'], ['BCS403', 'Software Engineering'], ['BCS405', 'Assembly Language & Microprocessor'], ['BCS407', 'Mobile Application Development']],
      5: [['BCS501', 'Cloud Computing'], ['BCS503', 'Big Data Analytics'], ['BCS505', 'Artificial Intelligence'], ['BCS507', 'Information Security']],
      6: [['BCS601', 'Internet of Things'], ['BCS603', 'Major Project (Part-II)'], ['BCS605', 'Seminar & Technical Communication'], ['BCS607', 'Internship & Summer Training Report']]
    }
  },
  {
    slug: 'mba', name: 'MBA Management Hub', short: 'MBA', icon: '📈',
    semesters: 4, branches: 'Finance, Marketing & HR',
    tagline: '4 Semesters · Finance, Marketing & HR',
    description: 'Master notes, DCF formulas, STP strategy & solved case study guides.',
    subjects: {
      1: [['MBA101', 'Management Process & Organisational Behaviour'], ['MBA103', 'Managerial Economics'], ['MBA105', 'Business Statistics'], ['MBA107', 'Accounting for Managers']],
      2: [['MBA201', 'Human Resource Management'], ['MBA203', 'Marketing Management'], ['MBA205', 'Financial Management'], ['MBA207', 'Business Ethics & CSR']],
      3: [['MBA301', 'Operations Management'], ['MBA303', 'Business Research Methods'], ['MBA305', 'Management Information Systems'], ['MBA307', 'International Business']],
      4: [['MBA401', 'Strategic Management'], ['MBA403', 'Entrepreneurship Development'], ['MBA405', 'Summer Internship & Project Report'], ['MBA407', 'Business Analytics']]
    }
  },
  {
    slug: 'bpharm', name: 'B.Pharm Pharmacy Hub', short: 'B.Pharm', icon: '💊',
    semesters: 8, branches: 'PCI BP-Series',
    tagline: '8 Semesters · PCI BP-Series',
    description: 'Pharmaceutics, Pharmacology, Med-Chem notes, lab manuals & solved PYQs.',
    subjects: {
      1: [['BP101', 'Human Anatomy & Physiology-I'], ['BP103', 'Pharmaceutical Inorganic Chemistry'], ['BP105', 'Remedial Mathematics'], ['BP107', 'Pharmaceutical English & Communication']],
      2: [['BP201', 'Human Anatomy & Physiology-II'], ['BP203', 'Pharmaceutical Organic Chemistry-I'], ['BP205', 'Biochemistry'], ['BP207', 'Computer Applications in Pharmacy']],
      3: [['BP301', 'Physical Pharmaceutics-I'], ['BP303', 'Pharmaceutical Organic Chemistry-II'], ['BP305', 'Pharmaceutics-I'], ['BP307', 'Pharmaceutical Analysis-I']],
      4: [['BP401', 'Physical Pharmaceutics-II'], ['BP403', 'Pharmaceutical Organic Chemistry-III'], ['BP405', 'Pharmaceutics-II'], ['BP407', 'Pharmacognosy-I']],
      5: [['BP501', 'Pharmacology-I'], ['BP503', 'Pharmaceutical Microbiology'], ['BP505', 'Medicinal Chemistry-I'], ['BP507', 'Pharmacognosy-II']],
      6: [['BP601', 'Pharmacology-II'], ['BP603', 'Medicinal Chemistry-II'], ['BP605', 'Industrial Pharmacy-I'], ['BP607', 'Pharmaceutical Biotechnology']],
      7: [['BP701', 'Pharmacology-III'], ['BP703', 'Medicinal Chemistry-III'], ['BP705', 'Industrial Pharmacy-II'], ['BP707', 'Instrumental Methods of Analysis']],
      8: [['BP801', 'Pharmaceutical Jurisprudence'], ['BP803', 'Biostatistics & Research Methodology'], ['BP805', 'Clinical Pharmacy & Therapeutics'], ['BP807', 'Major Project & Seminar']]
    }
  }
];

const UPDATES = [
  { date: '2026-12-01', tag: 'Exam', title: 'AKTU Even Semester Exam Datesheet 2026-27 Released', body: 'Dr. A.P.J. Abdul Kalam Technical University has released the even semester examination datesheet for B.Tech, BCA, MBA and B.Pharm. Practical exams begin mid-February; theory papers start in the first week of March. Download the PDF from the Exam Datesheet tool and note your paper codes carefully.' },
  { date: '2026-11-20', tag: 'Result', title: 'B.Tech Even Semester Results 2026 Declared', body: 'Results for B.Tech even semester (2nd, 4th, 6th, 8th) are now live on the AKTU results portal. SGPA has been uploaded branch-wise. Use our SGPA Calculator to convert your SGPA into percentage, and check carry-over subject norms if you have a backlog.' },
  { date: '2026-11-05', tag: 'Circular', title: 'Mid-Semester Test Schedule — All Colleges', body: 'AKTU has circulated the mid-semester test window for affiliated colleges. Tests are to be conducted within the notified dates with question patterns matching the prescribed syllabus. College heads must upload marks within 10 days of the last test.' },
  { date: '2026-10-18', tag: 'Syllabus', title: 'New Scheme Syllabus 2026-27 (w.e.f. 2026-27) Published', body: 'The revised syllabus for the 2026-27 session is now published for all UG programmes. Subject codes for first-year courses have been updated. Unit-wise notes and Quantum summaries on this site are being re-mapped to the new scheme — old-scheme PYQ folders stay available (2021–2026).' },
  { date: '2026-09-30', tag: 'Admission', title: 'AKTU Counselling & Admission Schedule 2026-27', body: 'UPSEE/JEE-based counselling rounds, document verification and fee payment deadlines have been announced. Candidates must upload caste/income certificates before the counselling window closes. Keep your registered email and phone active for OTP verification.' },
  { date: '2026-09-12', tag: 'Notice', title: 'Carry-Over (Backlog) Exam Form Fill-Up Open', body: 'Carry-over examination form fill-up is open for students with pending papers. Late fee applies after the notified last date. Verify your subject codes against the syllabus before submitting, and keep the payment receipt safe for the exam hall ticket.' }
];

const TOOLS = [
  { slug: 'sgpa', name: 'SGPA Calculator', icon: '🧮', description: 'Credits to % converter with grade points', url: '/sgpa.html', status: 'ready' },
  { slug: 'datesheet', name: 'Exam Datesheet', icon: '🗓️', description: 'AKTU timetable & schedule updates', url: '/updates.html', status: 'ready' },
  { slug: 'mock', name: 'Unit Mock Tests', icon: '🎯', description: 'Practice MCQs & answers', url: '/tools.html', status: 'soon' },
  { slug: 'admit', name: 'Admit Card & OneView', icon: '🪪', description: 'Hall ticket & result help', url: '/tools.html', status: 'soon' },
  { slug: 'folders', name: '5-Yr PYQ Folders', icon: '🗂️', description: '2021–2026 sorted archives', url: '/tools.html', status: 'soon' },
  { slug: 'quantum', name: 'Quantum & Syllabus', icon: '📖', description: 'Unit guides & AKTU scheme', url: '/tools.html', status: 'soon' },
  { slug: 'projects', name: 'College Projects', icon: '🏛️', description: 'Major / minor source & PPT', url: '/tools.html', status: 'soon' },
  { slug: 'updates', name: 'AKTU Updates', icon: '📣', description: 'Latest exam notifications', url: '/updates.html', status: 'ready' }
];

const SIZES = ['1.2 MB', '860 KB', '1.7 MB', '2.4 MB', '980 KB', '640 KB', '3.1 MB', '1.4 MB'];

function extraMaterial(courseSlug, idx) {
  if (courseSlug === 'mba') return { type: 'Case Study', title: 'Solved Case Study Guides', year: '2025-26', size: '1.6 MB' };
  if (courseSlug === 'bpharm') return { type: 'Lab Manual', title: 'Lab Manual & Viva Questions', year: '2025-26', size: '2.2 MB' };
  if (courseSlug === 'bca') return { type: 'Practical', title: 'Practical File & Viva Questions', year: '2025-26', size: '1.9 MB' };
  return { type: 'Practical', title: 'Lab Manual, Practical File & Viva', year: '2025-26', size: '2.0 MB' };
}

function seed() {
  const insertCourse = db.prepare(`INSERT INTO courses (slug, name, short, icon, semesters, tagline, description, branches)
                                  VALUES (@slug, @name, @short, @icon, @semesters, @tagline, @description, @branches)`);
  const insertSem = db.prepare(`INSERT INTO semesters (course_id, number, label) VALUES (?, ?, ?)`);
  const insertSub = db.prepare(`INSERT INTO subjects (semester_id, code, name, description) VALUES (?, ?, ?, ?)`);
  const insertMat = db.prepare(`INSERT INTO materials (subject_id, type, title, year, size, downloads) VALUES (?, ?, ?, ?, ?, ?)`);
  const insertUpd = db.prepare(`INSERT INTO updates (date, tag, title, body) VALUES (@date, @tag, @title, @body)`);
  const insertTool = db.prepare(`INSERT INTO tools (slug, name, icon, description, url, status) VALUES (@slug, @name, @icon, @description, @url, @status)`);

  const run = db.transaction(() => {
    let mIdx = 0;
    for (const c of COURSES) {
      const courseId = insertCourse.run(c).lastInsertRowid;
      for (let sem = 1; sem <= c.semesters; sem++) {
        const semId = insertSem.run(courseId, sem, `Semester ${sem}`).lastInsertRowid;
        const list = c.subjects[sem] || [];
        for (const [code, name] of list) {
          const subId = insertSub.run(semId, code, name,
            `${name} — unit-wise as per latest AKTU syllabus. Includes theory notes, previous year papers, model papers and practical/viva material.`).lastInsertRowid;
          const base = [
            { type: 'Notes', title: 'Unit-wise Complete Notes (All Units)', year: '2025-26', size: SIZES[mIdx % SIZES.length] },
            { type: 'PYQ', title: 'Previous Year Question Paper 2024-25 (Solved)', year: '2024-25', size: SIZES[(mIdx + 1) % SIZES.length] },
            { type: 'PYQ', title: 'Previous Year Question Paper 2023-24', year: '2023-24', size: SIZES[(mIdx + 2) % SIZES.length] },
            { type: 'Model Paper', title: 'Model Question Paper with Answers', year: '2025-26', size: SIZES[(mIdx + 3) % SIZES.length] },
            { type: 'Syllabus', title: 'Official Unit-wise Syllabus & Scheme', year: '2026-27', size: '320 KB' },
            extraMaterial(c.slug, mIdx)
          ];
          for (const mat of base) {
            const downloads = (mIdx * 137 + 43) % 860 + 21;
            insertMat.run(subId, mat.type, mat.title, mat.year, mat.size, downloads);
          }
          mIdx++;
        }
      }
    }
    for (const u of UPDATES) insertUpd.run(u);
    for (const t of TOOLS) insertTool.run(t);
  });
  run();

  // Derived stats
  const counts = {
    materials: db.prepare('SELECT COUNT(*) c FROM materials').get().c,
    subjects: db.prepare('SELECT COUNT(*) c FROM subjects').get().c,
    semesters: db.prepare('SELECT COUNT(*) c FROM semesters').get().c,
    types: db.prepare('SELECT COUNT(DISTINCT type) c FROM materials').get().c,
    courses: db.prepare('SELECT COUNT(*) c FROM courses').get().c
  };
  const ins = db.prepare('INSERT OR REPLACE INTO stats (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(counts)) ins.run(k, v);
}

db.exec(SCHEMA);
if (db.prepare('SELECT COUNT(*) c FROM courses').get().c === 0) seed();

/* Migrations — file upload support (admin panel) */
const matCols = db.prepare('PRAGMA table_info(materials)').all().map((c) => c.name);
if (!matCols.includes('file_path')) db.exec('ALTER TABLE materials ADD COLUMN file_path TEXT');
if (!matCols.includes('file_name')) db.exec('ALTER TABLE materials ADD COLUMN file_name TEXT');

module.exports = { db, dataDir };
