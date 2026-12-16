# 🚀 Website Live Kaise Karein — Deployment Guide

Ye package **AKTU Study Materials** full-stack website hai (Frontend + Backend API + SQLite database + Admin panel).

> ⚠️ **Important:** Is website me backend chalta hai (file upload, SGPA API, admin panel) — isliye aapki hosting par **Node.js** support hona zaroori hai. Sirf "static HTML" hosting par ye nahi chalegi.

---

## Package me kya hai

```
aktu-portal/
├── server.js          ← Backend (Express server) — startup file
├── db.js              ← Database init + auto-seed (pehli baar chalne par)
├── package.json       ← Dependencies + start command
├── package-lock.json
├── DEPLOY.md          ← ye guide
├── README.md          ← technical docs / API list
├── public/            ← Frontend (pages, CSS, JS)
│   ├── index.html, course.html, subject.html, sgpa.html,
│   ├── updates.html, tools.html, about.html, admin.html
│   ├── css/style.css
│   └── js/app.js
└── data/              ← server pehli run par khud bana lega
    ├── aktu.db        ← SQLite database (auto-seed hoga)
    └── uploads/       ← aapki uploaded files yahan jayengi
```

**Note:** `node_modules/` package me nahi hai (size ke liye) — `npm install` server par apne aap install kar lega.

---

## Option 1: cPanel / Hostinger / GoDaddy Shared Hosting (Node.js App)

Agar aapke hosting panel me **"Setup Node.js App"** (cPanel) ya **"Node.js"** (Hostinger hPanel) ka option hai:

1. **Zip upload karein**
   - File Manager kholiye → `public_html` (ya apni app directory) me jaiye
   - **Upload** → `aktustudy-materials-website.zip` upload karein → **Extract**

2. **Node.js App setup karein**
   - cPanel → **Setup Node.js App** → *Create Application*
   - **Application Root:** jahan zip extract ki (e.g. `public_html` ya `apps/app1/public_html`)
   - **Application Startup File:** `server.js`
   - **Node.js version:** 18 ya 20
   - **Create** dabayein — ye `npm install` khud karega

3. **Run**
   - *Run NPM Install* → *Start* (restart) dabayein
   - Panel jo **port** deta hai use `server.js` automatically use kar lega (env `PORT`)
   - ✅ Website live — domain se kholein

4. **Domain attach**
   - App settings me apna domain lagayein (Document Root wahi folder jisme extract kiya)

> Hostinger me: Websites → Manage → **Node.js** → Upload zip → select project → *Run npm install* → *Start*.

---

## Option 2: VPS / Cloud Server (Ubuntu — DigitalOcean, Contabo, AWS, Hetzner)

```bash
# 1. Server par zip upload karein (scp se), phir:
sudo apt update && sudo apt install -y nodejs npm unzip
# (ya nodesource se Node 20 install karein)

# 2. Extract
unzip aktustudy-materials-website.zip -d /var/www
cd /var/www/aktu-portal

# 3. Install + test
npm install
npm start          # → http://SERVER_IP:3000  (test karein)

# 4. Production ke liye pm2 se 24/7 chalayein
sudo npm install -g pm2
pm2 start server.js --name aktu-portal
pm2 save
pm2 startup       # server reboot par auto-start
```

**Nginx reverse proxy** (domain lagane ke liye) — `/etc/nginx/sites-available/aktu`:

```nginx
server {
    listen 80;
    server_name aapka-domain.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        client_max_body_size 60M;   # file upload limit
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/aktu /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
# HTTPS ke liye: sudo apt install certbot python3-certbot-nginx && sudo certbot --nginx
```

---

## Option 3: Render.com / Railway (Free Cloud — bina server ke)

1. Is package ko **GitHub repo** me push karein (`git init`, commit, push)
2. [render.com](https://render.com) → **New → Web Service** → repo connect karein
3. Settings:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free (ya paid)
4. ⚠️ **Database persistent rakhne ke liye** Render ki **Disk** ($ se) mount karein `/data` par — warna har redeploy par data reset hoga. (Disk nahi hai to bhi site chalegi, bas data reset hoga.)
5. Environment Variables me `ADMIN_TOKEN` apna strong token set karein

---

## 🌐 Deploy ke baad — zaroori settings

| # | Kaam | Kaise |
|---|------|------|
| 1 | **Admin token badlein** | Server start karte waqt: `ADMIN_TOKEN=apna-strong-token npm start` (ya panel ki Environment Variables me) |
| 2 | **Admin panel** | `https://aapka-domain.com/admin.html` |
| 3 | **Database backup** | `data/aktu.db` file regularly download karein |
| 4 | **Uploaded files backup** | `data/uploads/` folder |
| 5 | **Test karein** | Home, koi subject page, SGPA calculator, admin se ek file upload → download |

---

## ❌ Agar hosting sirf static (HTML) hai

Agar aapke plan me sirf HTML/CSS upload hota hai (koi Node support nahi):

- **Site ka frontend to dikhega**, lekin API, file upload, admin panel aur SGPA calculator **nahi chalenge**
- **Best solution:** Node.js wala hosting lein (upar Options 1–3), ya Render.com free use karein
- Ye package isi liye banaya gaya hai ki aap apni hosting par directly upload karke live kar sakein

---

## 🔍 Deploy ke baad quick test checklist

- [ ] Homepage khula (hero, courses, tools dikh rahe hain)
- [ ] Kisi subject ki **Download** button se PDF download hui
- [ ] **SGPA Calculator** result de raha hai
- [ ] `/admin.html` par token se login ho raha hai
- [ ] Admin se **file upload** ki aur wahi file download hui
- [ ] Updates page par naya notice dikh raha hai

---

**Problem aaye?** Hosting ka naam (cPanel/Hostinger/Render/VPS) batayein — main exact usi ke liye steps bata dunga. 🎯
