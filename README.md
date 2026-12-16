# AKTU Study Materials — Full-Stack Clone

[aktustudymatterials.com](https://aktustudymatterials.com/) jaisa **frontend + backend** portal — B.Tech, BCA, MBA & B.Pharm students ke liye semester-wise notes, PYQs, model papers, syllabus, practical files, tools aur updates.

## Tech Stack

| Layer     | Tech                                  |
|-----------|---------------------------------------|
| Backend   | Node.js + Express (REST API)          |
| Database  | SQLite via `better-sqlite3` (auto-seeded) |
| Frontend  | Vanilla HTML/CSS/JS (multi-page, no build step) |
| Downloads | Server-generated valid PDF files (no external deps) |

## Chalane ka tarika

```bash
cd aktu-portal
npm install
npm start          # → http://localhost:3000
```

Port badalne ke liye: `PORT=8080 npm start`

## Pages (Frontend)

| Page | Path | Kya hai |
|------|------|---------|
| Home | `/` | Hero, stats, tools grid, course hubs, FAQ, CTA |
| Course | `/course.html?course=btech&sem=3` | Semester tabs + subject cards |
| Subject | `/subject.html?id=14` | Study material list + PDF download |
| SGPA | `/sgpa.html` | Calculator (backend API se compute) |
| Updates | `/updates.html` | Exam notices / results / circulars feed |
| Tools | `/tools.html` | Saare student tools (ready + coming soon) |
| About | `/about.html` | About + contact form (DB me save) |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/courses` | 4 courses + subject/material counts |
| GET | `/api/courses/:slug` | Course + semesters |
| GET | `/api/subjects?course=btech&sem=3` | Semester-wise subjects |
| GET | `/api/subjects/:id` | Subject + materials + siblings |
| GET | `/api/materials/:id/download` | Valid PDF download (counter++ ) |
| GET | `/api/search?q=dbms` | Subject search (aliases: dbms, os, dsa…) |
| GET | `/api/stats` | Resources / subjects / semesters counts |
| GET | `/api/updates` | Exam updates feed |
| GET | `/api/tools` | Tools list |
| POST | `/api/sgpa` | `{subjects:[{grade,credit}]}` → SGPA, % |
| POST | `/api/contact` | Contact form → messages table |
| GET | `/api/contact` | Admin list (header: `x-admin-token: aktu-admin-2026`) |

## Database (SQLite — `data/aktu.db`)

Auto-seeded on first run:

- **4 courses** — B.Tech (8 sem), BCA (6), MBA (4), B.Pharm (8)
- **26 semesters · 105 subjects · 630 materials** (Notes, PYQ 2024-25/2023-24, Model Paper, Syllabus, Practical/Lab/Case Study)
- **6 AKTU updates**, **8 tools**, messages table

## 🛠️ Admin Panel — background me file upload

**URL:** `/admin.html` (footer me "Admin Panel (Staff)" link bhi hai)

| Kaam | Kaise |
|------|------|
| Login | Token daalein — default `aktu-admin-2026` (env `ADMIN_TOKEN` se badlein) |
| **File upload** | Files tab → Course → Semester → Subject cascade chuniye → type/title/year + file attach → Upload. File `data/uploads/` me save hoti hai |
| Download link | Uploaded file asli file deti hai; bina file ke demo placeholder PDF |
| Edit/Delete | Har row par Edit (metadata + file replace) aur Delete (file bhi delete) buttons |
| Naya subject | Subjects tab → course/sem/code/name → Add (duplicate code reject) |
| Updates post | Updates tab → date/tag/title/body → Publish — Updates page par turant |
| Messages | Contact inbox dekhein |

**Admin API** (sab par header: `x-admin-token: aktu-admin-2026`):

```
POST   /api/admin/login          {token}
GET    /api/admin/overview       stats + recent messages
GET    /api/admin/materials      ?course=&sem=&q=
POST   /api/admin/materials      multipart: subject_id,type,title,year,file
PUT    /api/admin/materials/:id  metadata (+ optional nayi file)
DELETE /api/admin/materials/:id  row + attached file delete
POST   /api/admin/subjects       {course_slug,sem,code,name}
GET/POST/PUT/DELETE /api/admin/updates[/:id]
GET    /api/admin/messages
```

File limits: PDF, DOCX, XLSX, PPTX, ZIP, TXT — max 60 MB.

## Notes

- Ye **independent educational demo** hai — official AKTU site nahi (disclaimer footer & about page me hai).
- Download buttons abhi generated demo PDFs dete hain — production me inki jagah asli PDF files lagayi ja sakti hain (`/api/materials/:id/download` route ko file serving se replace karke).
- Contact messages `x-admin-token` header se dekhe ja sakte hain (token `server.js` me `ADMIN_TOKEN`, env se override ho sakta hai).
