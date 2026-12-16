/* ============ Shared shell: header, footer, search, helpers ============ */
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const qs = (key) => new URLSearchParams(location.search).get(key);

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function toast(msg) {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2800);
}

function formatDate(iso) {
  try {
    return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return iso; }
}

/* ---------- Header ---------- */
const NAV_LINKS = [
  { href: '/index.html', label: 'Home', match: ['index.html', '/'] },
  { href: '/course.html?course=btech', label: 'B.Tech', match: ['course.html'] },
  { href: '/tools.html', label: 'Tools', match: ['tools.html', 'sgpa.html'] },
  { href: '/updates.html', label: 'Updates', match: ['updates.html'] },
  { href: '/about.html', label: 'About', match: ['about.html'] }
];

function renderHeader() {
  const host = $('#site-header');
  if (!host) return;
  const page = location.pathname.split('/').pop() || 'index.html';
  const links = NAV_LINKS.map((l) => {
    const active = l.match.includes(page) ||
      (page === 'subject.html' && l.match.includes('course.html')) ||
      (page === 'index.html' && l.match.includes('index.html'));
    return `<a href="${l.href}" class="${active ? 'active' : ''}">${l.label}</a>`;
  }).join('');

  host.innerHTML = `
  <div class="notice-bar">
    <div class="notice-track">
      <span><span class="dot">●</span> सूचना: इस वेबसाइट पर अभी मुख्य स्टडी कंटेंट (Notes PDFs, Datesheets & Notices) मैन्युअल रूप से अपलोड किया जा रहा है — नया कंटेंट जल्द ही उपलब्ध होगा!</span>
      <span><span class="dot">●</span> Notice: Content upload is in progress — Notes, Exam Datesheets, Projects &amp; Circulars are coming soon!</span>
      <span><span class="dot">●</span> 5-Year PYQ Folders (2021–2026) · Free PDFs · No login needed</span>
      <span><span class="dot">●</span> सूचना: इस वेबसाइट पर अभी मुख्य स्टडी कंटेंट (Notes PDFs, Datesheets & Notices) मैन्युअल रूप से अपलोड किया जा रहा है — नया कंटेंट जल्द ही उपलब्ध होगा!</span>
      <span><span class="dot">●</span> Notice: Content upload is in progress — Notes, Exam Datesheets, Projects &amp; Circulars are coming soon!</span>
    </div>
  </div>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/index.html">
        <span class="brand-mark">AKTU</span>
        <span>Study Materials<small>Free Notes · PYQ · Datesheets</small></span>
      </a>
      <nav class="nav">${links}</nav>
      <div class="header-right">
        <div class="search-wrap">
          <input class="search-input" id="global-search" type="search" placeholder="Search subject or code…" autocomplete="off" />
          <div class="search-results" id="search-results"></div>
        </div>
        <a class="btn btn-primary btn-sm" href="/sgpa.html">SGPA</a>
      </div>
    </div>
  </header>`;
  wireSearch();
}

/* ---------- Global search ---------- */
function wireSearch() {
  const input = $('#global-search');
  const box = $('#search-results');
  if (!input || !box) return;
  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) { box.classList.remove('open'); return; }
    timer = setTimeout(async () => {
      try {
        const { results } = await api('/api/search?q=' + encodeURIComponent(q));
        if (!results.length) {
          box.innerHTML = `<div class="search-empty">"${esc(q)}" ke liye koi subject nahi mila.</div>`;
        } else {
          box.innerHTML = results.map((r) => `
            <a href="/subject.html?id=${r.id}">
              <span class="sr-code">${esc(r.code)}</span>${esc(r.name)}
              <span class="sr-meta">${esc(r.course_short)} · Sem ${r.sem} · ${r.material_count} files</span>
            </a>`).join('');
        }
        box.classList.add('open');
      } catch (e) {
        box.innerHTML = `<div class="search-empty">Search failed — backend is down.</div>`;
        box.classList.add('open');
      }
    }, 220);
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) box.classList.remove('open');
  });
}

/* ---------- Footer ---------- */
function renderFooter() {
  const host = $('#site-footer');
  if (!host) return;
  const year = new Date().getFullYear();
  host.innerHTML = `
  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <div class="footer-brand"><span class="brand-mark">AKTU</span> Study Materials</div>
          <p class="footer-desc">Free handwritten lecture notes, Quantum summaries, solved PYQs, exam datesheets and final-year college projects — sorted course-wise and semester-wise for AKTU students.</p>
          <div class="footer-note">⚠️ This is an independent educational portal. It is <b>not</b> affiliated with, endorsed by, or connected to Dr. A.P.J. Abdul Kalam Technical University (AKTU), Lucknow. For official notices always check aktu.ac.in.</div>
        </div>
        <div>
          <h4>Quick Links</h4>
          <a href="/index.html">Home</a>
          <a href="/tools.html">Student Tools</a>
          <a href="/sgpa.html">SGPA Calculator</a>
          <a href="/updates.html">AKTU Updates</a>
          <a href="/about.html">About & Contact</a>
          <a href="/admin.html">Admin Panel (Staff)</a>
        </div>
        <div>
          <h4>Courses</h4>
          <a href="/course.html?course=btech">B.Tech (8 Sem)</a>
          <a href="/course.html?course=bca">BCA (6 Sem)</a>
          <a href="/course.html?course=mba">MBA (4 Sem)</a>
          <a href="/course.html?course=bpharm">B.Pharm (8 Sem)</a>
        </div>
        <div>
          <h4>Contact</h4>
          <a href="mailto:help@aktustudymaterials.com">help@aktustudymaterials.com</a>
          <a href="/about.html#contact">Feedback / Copyright</a>
          <p style="padding:8px 0 0">Copyright issue? Email us and we will remove that matter within 48 hours.</p>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${year} AKTU Study Materials — made for students, by students.</span>
        <span>Education purpose only · Free forever · No login required</span>
      </div>
    </div>
  </footer>`;
}

document.addEventListener('DOMContentLoaded', () => {
  renderHeader();
  renderFooter();
});
