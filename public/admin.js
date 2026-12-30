// Admin dashboard
import { $, $$, esc, link, api, toast, theme, sheet, close, icon } from '/app.js';

const area = (k, label, help) => [k, label, 'area', help];
const PAGES = {
  homepage: ['Homepage', [['heroEyebrow', 'Small heading'], ['heroTitle', 'Main heading'], area('heroText', 'Intro text'), ['heroButton', 'Button text'], ['heroImages', 'Sliding images', 'images'],
    area('sections', 'Sections in order', 'One per line: categories, featured, steps, reviews, banner. Delete a line to hide it.'), ['stepsTitle', 'Steps heading'], area('steps', 'Steps', 'Title | Description'), ['bannerTitle', 'Banner heading'], area('bannerText', 'Banner text')]],
  appearance: ['Appearance', [['name', 'Website name'], ['tagline', 'Tagline'], ['logo', 'Logo', 'image'], ['favicon', 'Favicon', 'image'], ['colors.bg', 'Background', 'color'], ['colors.surface', 'Cards', 'color'], ['colors.ink', 'Text', 'color'], ['colors.accent', 'Buttons and highlights', 'color'], ['currency', 'Currency symbol']]],
  contact: ['Contact and social', [area('contactText', 'Contact page text'), ['phone', 'Phone'], ['whatsapp', 'WhatsApp with country code'], ['email', 'Email'], area('address', 'Address'), ['instagram', 'Instagram link'], ['youtube', 'YouTube link'], ['facebook', 'Facebook link'], ['pinterest', 'Pinterest link']]],
  payment: ['Payment and thank you', [area('payment', 'Payment instructions'), ['thanksTitle', 'Thank-you heading'], area('thanksText', 'Thank-you message')]],
  pages: ['Pages and navigation', [area('nav', 'Menu links', 'Label | /path'), area('about', 'About'), area('faq', 'FAQ', 'Question | Answer'), area('privacy', 'Privacy policy'), area('terms', 'Terms'), area('refund', 'Refund policy')]],
  seo: ['SEO and maintenance', [['seoTitle', 'Search title'], area('seoDescription', 'Search description'), ['seoImage', 'Sharing image', 'image'], ['maintenance', 'Maintenance mode', 'check'], area('maintenanceText', 'Maintenance message')]]
};
const PRODUCT = [['title', 'Name'], ['category_id', 'Category', 'category'], ['price', 'Price', 'number'], ['old_price', 'Old price (optional)', 'number'], ['summary', 'Short line'], area('description', 'Description'), area('features', 'Features', 'One per line'),
  ['image', 'Main image', 'image'], ['gallery', 'More images', 'images'], ['preview_url', 'Live preview link (https)'], ['accent', 'Design colour', 'color'], ['badge', 'Badge'], ['featured', 'Show on homepage', 'check'], ['active', 'Visible in shop', 'check'], ['sort', 'Position', 'number']];
const TABS = { overview: 'Overview', products: 'Products', categories: 'Categories', orders: 'Orders', reviews: 'Reviews', images: 'Images', ...Object.fromEntries(Object.entries(PAGES).map(([k, v]) => [k, v[0]])), security: 'Password' };
let cats = [];

function field([k, label, type = 'text', help], value) {
  const hint = help ? `<small>${esc(help)}</small>` : '';
  if (type === 'check') return `<label class="check"><input type="checkbox" name="${k}" ${+value ? 'checked' : ''}> ${label}</label>`;
  if (type === 'area') return `<label>${label}${hint}<textarea name="${k}" rows="5">${esc(value)}</textarea></label>`;
  if (type === 'category') return `<label>${label}<select name="${k}"><option value="">None</option>${cats.map(c => `<option value="${c.id}" ${c.id === value ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>`;
  if (type === 'image' || type === 'images') return `<label>${label}<small>${type === 'images' ? 'One link per line' : 'Paste a link or upload'}</small>${type === 'images' ? `<textarea name="${k}" rows="3">${esc(value)}</textarea>` : `<input name="${k}" value="${esc(value)}">`}<input type="file" accept="image/*" data-upload="${k}" ${type === 'images' ? 'multiple' : ''}></label>`;
  if (type === 'color') return `<label class="check"><input type="color" name="${k}" value="${/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'}"> ${label}</label>`;
  return `<label>${label}<input name="${k}" type="${type}" value="${esc(value)}" ${type === 'number' ? 'min="0" inputmode="numeric"' : ''}></label>`;
}
const values = (form, fields) => Object.fromEntries(fields.map(([k, , type]) => [k, type === 'check' ? (form.elements[k].checked ? 1 : 0) : form.elements[k].value]));

// Shrinks photos on the phone before upload.
async function upload(file) {
  const bmp = await createImageBitmap(file);
  let size = 1400, blob;
  do {
    const scale = Math.min(1, size / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, bmp.width * scale); c.height = Math.max(1, bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    blob = await new Promise(r => c.toBlob(r, 'image/webp', .82));
    size *= .75;
  } while (blob.size > 850000);
  const res = await fetch('/api/admin/upload', { method: 'POST', headers: { 'content-type': blob.type }, body: blob });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error);
  return out.url;
}

function auth(setup) {
  $('#app').innerHTML = `<section class="auth"><h1>${setup ? 'Create admin' : 'Sign in'}</h1><form id="auth">
  ${setup ? '<label>Setup key<input name="key" type="password" required></label>' : ''}<label>Username<input name="username" required autocomplete="username"></label>
  <label>Password<input name="password" type="password" required autocomplete="${setup ? 'new-password' : 'current-password'}" ${setup ? 'minlength="10"' : ''}></label><button class="btn">${setup ? 'Create account' : 'Sign in'}</button></form></section>`;
  $('#auth').onsubmit = async e => {
    e.preventDefault();
    try { await api('admin/' + (setup ? 'setup' : 'login'), Object.fromEntries(new FormData(e.target))); show(); } catch (err) { toast(err.message); }
  };
}
function layout(tab) {
  $('#app').innerHTML = `<div class="admin"><header><a class="brand" href="/"><strong>Studio</strong></a><button class="btn small ghost" id="out">Sign out</button></header>
  <div class="chips tabbar">${Object.entries(TABS).map(([k, v]) => `<button class="chip ${k === tab ? 'on' : ''}" data-tab="${k}">${v}</button>`).join('')}</div><main class="enter" id="view"><div class="loader"></div></main></div>`;
  $('#out').onclick = async () => { await api('admin/logout', {}); show(); };
  $$('[data-tab]').forEach(b => b.onclick = () => { location.hash = b.dataset.tab; });
  $('.chip.on').scrollIntoView({ inline: 'center', block: 'nearest' });
}
const row = (title, sub, end, id) => `<button class="row" data-id="${id}"><div><b>${esc(title)}</b><small>${esc(sub)}</small></div><span class="end">${esc(end)}</span></button>`;
function editor(title, fields, item, path, after) {
  sheet(`<h2>${title}</h2><form id="edit">${fields.map(f => field(f, item[f[0]] ?? '')).join('')}<button class="btn">Save</button>${item.id ? '<button type="button" class="btn ghost" id="del">Delete</button>' : ''}</form>`);
  $('#edit').onsubmit = async e => {
    e.preventDefault();
    try {
      const v = values(e.target, fields);
      if (v.accent === '#000000') v.accent = '';
      await api(`admin/${path}${item.id ? '/' + item.id : ''}`, v, item.id ? 'PUT' : 'POST'); close(); toast('Saved'); after();
    } catch (err) { toast(err.message); }
  };
  if (item.id) $('#del').onclick = async () => { if (confirm('Delete this permanently?')) { await api(`admin/${path}/${item.id}`, null, 'DELETE'); close(); after(); } };
}

const views = {
  async overview(v) {
    const d = await api('admin/overview'), c = d.counts;
    v.innerHTML = `<h1>Overview</h1><div class="stats">${[['Products', c.products], ['Orders', c.orders], ['New orders', c.fresh], ['Reviews waiting', c.pending], ['Paid value', c.revenue]].map(([a, b]) => `<div class="panel"><small>${a}</small><b>${b}</b></div>`).join('')}</div><h2>Recent orders</h2>
    ${d.recent.map(o => `<div class="row"><div><b>${esc(o.name)}</b><small>${esc(o.product_title)}</small></div><span class="end">${esc(o.status)}</span></div>`).join('') || '<p class="muted">No orders yet.</p>'}`;
  },
  async products(v) { await list(v, 'products', 'Products', PRODUCT, p => row(p.title, p.active ? 'Visible' : 'Hidden', p.price, p.id), { active: 1 }); },
  async categories(v) { await list(v, 'categories', 'Categories', [['name', 'Name'], ['sort', 'Position', 'number']], c => row(c.name, 'Position ' + c.sort, '', c.id), {}); },
  async orders(v) {
    const items = await api('admin/orders');
    v.innerHTML = `<h1>Orders</h1>${items.map(o => row(o.name + ' · ' + o.product_title, o.code + ' · ' + o.created_at.slice(0, 10), o.status, o.id)).join('') || '<p class="muted">No orders yet.</p>'}`;
    $$('[data-id]', v).forEach(b => b.onclick = () => {
      const o = items.find(x => x.id === +b.dataset.id);
      sheet(`<h2>${esc(o.code)}</h2><dl>${[['Design', o.product_title], ['Price', o.price], ['Name', o.name], ['Phone', o.phone], ['Instagram', o.instagram], ['Email', o.email], ['Occasion', o.occasion], ['Needed by', o.needed_on], ['Message', o.message]].filter(x => x[1]).map(([a, c]) => `<dt>${a}</dt><dd>${esc(c)}</dd>`).join('')}</dl>
      <form id="edit"><label>Status<select name="status">${['new', 'contacted', 'paid', 'in progress', 'delivered', 'cancelled'].map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label>Private note<textarea name="note">${esc(o.note)}</textarea></label><button class="btn">Save</button><button type="button" class="btn ghost" id="del">Delete</button></form>`);
      $('#edit').onsubmit = async e => { e.preventDefault(); await api('admin/orders/' + o.id, Object.fromEntries(new FormData(e.target)), 'PUT'); close(); show(); };
      $('#del').onclick = async () => { if (confirm('Delete this order?')) { await api('admin/orders/' + o.id, null, 'DELETE'); close(); show(); } };
    });
  },
  async reviews(v) {
    const items = await api('admin/reviews');
    v.innerHTML = `<h1>Reviews</h1>${items.map(r => `<div class="panel"><b>${esc(r.name)} · ${r.rating}/5</b><small>${esc(r.product)} · ${r.status}</small><p>${esc(r.body)}</p><div class="actions"><button class="btn small" data-set="${r.id}" data-status="${r.status === 'approved' ? 'pending' : 'approved'}">${r.status === 'approved' ? 'Hide' : 'Approve'}</button><button class="btn small ghost" data-del="${r.id}">Delete</button></div></div>`).join('') || '<p class="muted">No reviews yet.</p>'}`;
    $$('[data-set]', v).forEach(b => b.onclick = async () => { await api('admin/reviews/' + b.dataset.set, { status: b.dataset.status }, 'PUT'); show(); });
    $$('[data-del]', v).forEach(b => b.onclick = async () => { if (confirm('Delete this review?')) { await api('admin/reviews/' + b.dataset.del, null, 'DELETE'); show(); } });
  },
  async images(v) {
    const items = await api('admin/images');
    v.innerHTML = `<h1>Images</h1><label>Upload<input type="file" accept="image/*" multiple id="files"></label><div class="thumbs">${items.map(i => `<figure><img src="/img/${esc(i.key)}" alt="" loading="lazy"><button class="btn small ghost" data-copy="/img/${esc(i.key)}">Copy link</button><button class="btn small ghost" data-del="${esc(i.key)}">Delete</button></figure>`).join('')}</div>`;
    $('#files').onchange = async e => { try { for (const f of e.target.files) await upload(f); show(); } catch (err) { toast(err.message); } };
    $$('[data-copy]', v).forEach(b => b.onclick = () => navigator.clipboard.writeText(b.dataset.copy).then(() => toast('Link copied')));
    $$('[data-del]', v).forEach(b => b.onclick = async () => { if (confirm('Delete this image? Pages using it will lose it.')) { await api('admin/images/' + b.dataset.del, null, 'DELETE'); show(); } });
  },
  async security(v) {
    v.innerHTML = `<h1>Password</h1><form id="pw"><label>Current password<input type="password" name="current" required></label><label>New password<input type="password" name="password" required minlength="10"></label><button class="btn">Change password</button></form>`;
    $('#pw').onsubmit = async e => { e.preventDefault(); try { await api('admin/password', Object.fromEntries(new FormData(e.target))); e.target.reset(); toast('Password changed'); } catch (err) { toast(err.message); } };
  }
};
async function list(v, path, title, fields, draw, blank) {
  if (path === 'products') cats = await api('admin/categories');
  const items = await api('admin/' + path);
  v.innerHTML = `<div class="head"><h1>${title}</h1><button class="btn small" id="add">Add</button></div>${items.map(draw).join('') || '<p class="muted">Nothing here yet.</p>'}`;
  $('#add').onclick = () => editor('New', fields, { ...blank }, path, show);
  $$('[data-id]', v).forEach(b => b.onclick = () => editor('Edit', fields, items.find(x => x.id === +b.dataset.id), path, show));
}
async function settingsView(v, tab) {
  const [title, fields] = PAGES[tab], s = await api('admin/settings');
  const get = k => k.startsWith('colors.') ? s.colors[k.slice(7)] : k === 'maintenance' ? +s[k] : s[k];
  v.innerHTML = `<h1>${title}</h1><form id="set">${fields.map(f => field(f, get(f[0]))).join('')}<button class="btn">Save changes</button></form>`;
  $('#set').onsubmit = async e => {
    e.preventDefault();
    const out = {};
    for (const [k, val] of Object.entries(values(e.target, fields))) {
      if (k.startsWith('colors.')) (out.colors ||= { ...s.colors })[k.slice(7)] = val;
      else out[k] = k === 'maintenance' ? !!val : val;
    }
    try { const next = await api('admin/settings', out, 'PUT'); theme(next); toast('Saved'); } catch (err) { toast(err.message); }
  };
}
async function show() {
  close();
  try {
    const st = await api('admin/status');
    if (!st.loggedIn) return auth(st.setup);
    const tab = TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'overview';
    layout(tab);
    const v = $('#view');
    if (PAGES[tab]) await settingsView(v, tab); else await views[tab](v);
  } catch (err) { toast(err.message); if (err.status === 401) auth(false); }
}

export async function admin() {
  const m = document.createElement('link'); m.rel = 'manifest'; m.href = '/manifest.webmanifest'; document.head.append(m);
  addEventListener('hashchange', show);
  document.addEventListener('click', e => e.target.closest('[data-close]') && close());
  document.addEventListener('change', async e => {
    const input = e.target, key = input.dataset?.upload;
    if (!key) return;
    const target = input.form.elements[key];
    toast('Uploading');
    try {
      for (const f of input.files) { const url = await upload(f); target.value = target.tagName === 'TEXTAREA' ? (target.value.trim() + '\n' + url).trim() : url; }
      toast('Uploaded. Remember to save.');
    } catch (err) { toast(err.message); }
    input.value = '';
  });
  try { theme(await api('admin/settings')); } catch {}
  show();
}
