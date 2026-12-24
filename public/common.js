// common.js - helpers shared by every page: fetch wrapper, header with role-based nav
const $ = (id) => document.getElementById(id);

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const timeOf = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const minutesAgo = (d) => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 60000));

// api('GET', '/api/menu') or api('POST', '/api/orders', { ... }) -> { status, data }
// A FormData body (file upload) is sent as it is; the browser sets its own Content-Type.
async function api(method, url, body, quiet) {
  const opts = { method, headers: {} };
  if (body instanceof FormData) {
    opts.body = body;
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  let data;
  try { data = await res.json(); } catch { data = {}; }
  const r = { status: res.status, data };
  if (res.status === 401 && !location.pathname.startsWith('/login')) location.href = '/login.html';
  return r;
}

// Shows a green or yellow message in a .ok / .warn box for a few seconds.
function flash(el, text, good) {
  el.className = good ? 'ok' : 'warn';
  el.textContent = text;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.textContent = ''; }, 5000);
}

// Fills the header: restaurant name, links this role may open, who is logged in, logout.
// Returns the logged-in user. The server checks the role again on every page and API call.
const PAGES = [
  { href: '/cashier', label: 'Cashier', roles: ['cashier', 'admin'] },
  { href: '/kitchen', label: 'Kitchen', roles: ['kitchen', 'admin'] },
  { href: '/admin', label: 'Admin', roles: ['admin'] },
];

async function initHeader() {
  const [me, profile] = await Promise.all([api('GET', '/api/auth/me', undefined, true), api('GET', '/api/profile', undefined, true)]);
  if (me.status !== 200) { location.href = '/login.html'; return null; }
  const user = me.data;
  $('restName').textContent = profile.data.name || 'DineDesk';
  showLogo(profile.data.logo_url);
  document.title = document.title.replace('DineDesk', profile.data.name || 'DineDesk');
  $('nav').innerHTML = PAGES.filter((p) => p.roles.includes(user.role))
    .map((p) => `<a href="${p.href}" class="${location.pathname === p.href ? 'active' : ''}">${p.label}</a>`).join('');
  $('me').innerHTML = `<span>${escapeHtml(user.full_name)}</span> <span class="pill role-${user.role}">${user.role}</span>
    <button class="ghost small" id="logoutBtn">Log out</button>`;
  $('logoutBtn').addEventListener('click', async () => {
    await api('POST', '/api/auth/logout');
    location.href = '/login.html';
  });
  return user;
}

// ---- images: upload from the device, or paste a link ------------------------------
// Sends one image to the server as a form (multer reads the "image" field).
async function uploadFile(file, url) {
  if (!file) return { status: 0, data: { error: 'No file chosen' } };
  if (file.size > 2 * 1024 * 1024) return { status: 0, data: { error: 'Image must be under 2 MB' } };
  const form = new FormData();
  form.append('image', file);
  return api('POST', url, form);
}
// Adds "Upload from device" + a live preview under a URL input. Pasting a link or uploading both fill the same box.
function attachUploader(id) {
  const input = $(id);
  const box = document.createElement('div');
  box.className = 'img-tools';
  box.innerHTML = '<button type="button" class="ghost small">Upload from device</button><img class="thumb" alt="" hidden><span class="hint"></span>' +
    '<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden>';
  input.insertAdjacentElement('afterend', box);
  const [btn, img, hint, file] = box.children;
  const show = () => { const v = input.value.trim(); hint.textContent = ''; img.hidden = !v; if (v) img.src = v; };
  img.onerror = () => { img.hidden = true; hint.textContent = "Can't load this image. Check the link."; };
  input.addEventListener('input', show);
  if (input.form) input.form.addEventListener('reset', () => setTimeout(show));
  btn.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    hint.textContent = 'Uploading…';
    const r = await uploadFile(file.files[0], '/api/uploads/image');
    file.value = '';
    if (r.status === 200) { input.value = r.data.url; show(); } else hint.textContent = r.data.error || 'Upload failed';
  });
}
// Puts the restaurant logo first in the page header (login page too).
function showLogo(url) {
  const h = $('restName').closest('header');
  let img = h.querySelector(':scope > .logo');
  if (!url) { if (img) img.remove(); return; }
  if (!img) { img = document.createElement('img'); img.className = 'logo'; img.alt = ''; img.onerror = () => img.remove(); h.prepend(img); }
  img.src = url;
}
