// StyleByCidd storefront. All content comes from the admin panel.
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const link = u => /^(https?:\/\/|\/(?!\/)|mailto:|tel:)/i.test(u || '') ? esc(u) : '';
export const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
export const pairs = s => lines(s).map(l => { const [a, ...b] = l.split('|'); return [a.trim(), b.join('|').trim()]; });
export async function api(path, data, method) {
  const res = await fetch('/api/' + path, { method: method || (data ? 'POST' : 'GET'), headers: data ? { 'content-type': 'application/json' } : {}, body: data ? JSON.stringify(data) : undefined });
  const out = await res.json().catch(() => ({ error: 'No connection' }));
  if (!res.ok || out.error && !Array.isArray(out)) throw Object.assign(new Error(out.error || 'Request failed'), { status: res.status });
  return out;
}
export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(t.timer); t.timer = setTimeout(() => t.classList.remove('on'), 2600);
}
const paths = {
  home: 'M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  heart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20', menu: 'M4 7h16M4 12h16M4 17h10', close: 'M6 6l12 12M18 6 6 18',
  arrow: 'M5 12h14M13 6l6 6-6 6', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'
};
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]}"/></svg>`;

let data, me = { user: null, wishlist: [], orders: [] }, site, filter = { cat: 0, text: '', sort: 'featured' };
const money = n => esc(site.currency) + Number(n).toLocaleString('en-IN');
const liked = id => me.wishlist.includes(id);
const accent = p => /^#[0-9a-f]{6}$/i.test(p.accent) && p.accent.toLowerCase() !== '#000000' ? `style="--accent:${p.accent}"` : '';
const picture = (src, alt) => link(src) ? `<img src="${link(src)}" alt="${esc(alt)}" loading="lazy">` : `<span class="blank">${esc((alt || 'S')[0])}</span>`;
const heart = p => `<button class="heart ${liked(p.id) ? 'on' : ''}" data-like="${p.id}" aria-label="Wishlist" aria-pressed="${liked(p.id)}">${icon('heart')}</button>`;
const rating = p => p.reviews ? `<small class="rate"><b>&#9733;</b> ${p.rating} (${p.reviews})</small>` : '';

const card = p => `<article class="card reveal" ${accent(p)}>
  <a href="/design/${p.id}" class="shot">${picture(p.image, p.title)}${p.badge ? `<em>${esc(p.badge)}</em>` : ''}</a>${heart(p)}
  <div class="info"><a href="/design/${p.id}"><h3>${esc(p.title)}</h3></a>${rating(p)}
  <p class="price">${money(p.price)}${p.old_price > p.price ? `<s>${money(p.old_price)}</s>` : ''}</p>
  <button class="btn small" data-order="${p.id}">Order now</button></div></article>`;
const gridOf = (list, empty) => list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<div class="empty"><p>${empty}</p><a class="btn ghost" href="/shop">Browse designs</a></div>`;
const head = (title, to) => `<div class="head"><h2>${esc(title)}</h2>${to ? `<a href="${to}">View all ${icon('arrow')}</a>` : ''}</div>`;
const chips = () => `<div class="chips">${[{ id: 0, name: 'All' }, ...data.categories].map(c => `<button class="chip ${filter.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`).join('')}</div>`;
const quotes = list => `<div class="rail">${list.map(r => `<blockquote><b class="stars">${'&#9733;'.repeat(r.rating)}</b><p>${esc(r.body)}</p><footer>${esc(r.name)}${r.product ? `<small>${esc(r.product)}</small>` : ''}</footer></blockquote>`).join('')}</div>`;

const sections = {
  categories: () => data.categories.length ? chips() : '',
  featured: () => {
    const f = data.products.filter(p => p.featured);
    return data.products.length ? `<section>${head('Popular designs', '/shop')}${gridOf((f.length ? f : data.products).slice(0, 8), '')}</section>` : `<section class="empty"><p>New designs are on their way.</p></section>`;
  },
  steps: () => `<section>${head(site.stepsTitle)}<ol class="steps">${pairs(site.steps).map(([a, b]) => `<li class="reveal"><h3>${esc(a)}</h3><p>${esc(b)}</p></li>`).join('')}</ol></section>`,
  reviews: () => data.reviews.length ? `<section>${head('Kind words')}${quotes(data.reviews.slice(0, 10))}</section>` : '',
  banner: () => `<section class="banner reveal"><h2>${esc(site.bannerTitle)}</h2><p>${esc(site.bannerText)}</p><a class="btn light" href="/contact">Talk to us</a></section>`
};

function hero() {
  const imgs = lines(site.heroImages).filter(link);
  return `<section class="hero"><div class="copy"><span class="eyebrow">${esc(site.heroEyebrow)}</span><h1>${esc(site.heroTitle)}</h1><p>${esc(site.heroText)}</p><a class="btn" href="/shop">${esc(site.heroButton)} ${icon('arrow')}</a></div>
  <div class="art">${imgs.length ? `<div class="slides">${imgs.map(i => `<img src="${link(i)}" alt="">`).join('')}</div>` : '<div class="shapes"><i></i><i></i><i></i></div>'}</div>
  ${imgs.length > 1 ? `<div class="dots">${imgs.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}</section>`;
}
function shopList() {
  const t = filter.text.toLowerCase();
  const list = data.products.filter(p => (!filter.cat || p.category_id === filter.cat) && (p.title + ' ' + p.summary).toLowerCase().includes(t));
  if (filter.sort === 'low') list.sort((a, b) => a.price - b.price);
  if (filter.sort === 'high') list.sort((a, b) => b.price - a.price);
  return gridOf(list, 'No designs match yet.');
}
function detail(id) {
  const p = data.products.find(x => x.id === id);
  if (!p) return notFound();
  const shots = [p.image, ...lines(p.gallery)].filter(link);
  const reviews = data.reviews.filter(r => r.product_id === id);
  return `<div class="detail" ${accent(p)}>
  <div><div class="gallery">${shots.length ? shots.map(s => picture(s, p.title)).join('') : picture('', p.title)}</div></div>
  <div class="about">${p.badge ? `<span class="eyebrow">${esc(p.badge)}</span>` : ''}<h1>${esc(p.title)}</h1>${rating(p)}<p>${esc(p.summary)}</p>
  <p class="price big">${money(p.price)}${p.old_price > p.price ? `<s>${money(p.old_price)}</s>` : ''}</p>
  <div class="actions"><button class="btn" data-order="${p.id}">Order now</button>${link(p.preview_url) ? `<button class="btn ghost" data-preview="${p.id}">${icon('eye')} Live preview</button>` : ''}${heart(p)}</div>
  <div class="text">${lines(p.description).map(l => `<p>${esc(l)}</p>`).join('')}</div>
  ${lines(p.features).length ? `<ul class="ticks">${lines(p.features).map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}</div></div>
  <section>${head('Reviews')}${reviews.length ? quotes(reviews) : '<p class="muted">No reviews yet.</p>'}
  <details class="panel"><summary>Write a review</summary><form data-form="review" data-id="${p.id}">
  <label>Your name<input name="name" required maxlength="60"></label><label>Rating<select name="rating">${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${n} out of 5</option>`).join('')}</select></label>
  <label>Review<textarea name="body" required maxlength="700" rows="4"></textarea></label><button class="btn">Submit review</button></form></details></section>`;
}
const text = (title, body) => `<section class="prose"><h1>${title}</h1>${lines(body).map(l => `<p>${esc(l)}</p>`).join('')}</section>`;
const socials = () => [['Instagram', site.instagram], ['YouTube', site.youtube], ['Facebook', site.facebook], ['Pinterest', site.pinterest]].filter(s => link(s[1])).map(([n, u]) => `<a class="chip" href="${link(u)}" target="_blank" rel="noopener">${n}</a>`).join('');
const contacts = () => {
  const wa = String(site.whatsapp).replace(/\D/g, ''), tel = String(site.phone).replace(/[^\d+]/g, '');
  return `<div class="actions">${wa ? `<a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${tel ? `<a class="btn ghost" href="tel:${tel}">Call</a>` : ''}${site.email ? `<a class="btn ghost" href="mailto:${esc(site.email)}">Email</a>` : ''}</div><div class="chips">${socials()}</div>`;
};
function account() {
  return `<section class="prose"><h1>${me.user?.name ? 'Hello, ' + esc(me.user.name) : 'Your account'}</h1>
  <p>You are browsing ${me.user?.saved ? 'with a saved account' : 'as a guest'}. Your wishlist and orders stay on this phone.</p>
  ${me.orders.length ? `<h2>Orders</h2>${me.orders.map(o => `<div class="row"><div><b>${esc(o.product_title)}</b><small>${esc(o.code)}</small></div><div class="end">${money(o.price)}<small>${esc(o.status)}</small></div></div>`).join('')}` : ''}
  <div class="panel"><h3>Keep your account</h3><p>Get a private code to open your wishlist on another device. Creating a new code replaces the old one.</p>
  <form data-form="save"><label>Name<input name="name" maxlength="60" value="${esc(me.user?.name || '')}"></label><button class="btn">Create my code</button></form></div>
  <div class="panel"><h3>I have a code</h3><form data-form="restore"><label>Code<input name="code" required autocomplete="off"></label><button class="btn ghost">Sign in</button></form></div>
  ${data.google ? '<div id="google"></div>' : ''}${me.user ? '<button class="btn ghost" data-logout>Sign out</button>' : ''}</section>`;
}
const notFound = () => `<section class="empty"><h1>Page not found</h1><a class="btn" href="/">Back home</a></section>`;

const routes = {
  '/': () => `<a class="search home" href="/shop">${icon('search')}<span>Search designs</span></a>` + hero() + lines(site.sections).map(s => sections[s]?.() || '').join(''),
  '/shop': () => `<section><h1>All designs</h1><div class="search">${icon('search')}<input id="search" type="search" placeholder="Search designs" value="${esc(filter.text)}" aria-label="Search"></div>${chips()}
    <select id="sort" aria-label="Sort"><option value="featured">Recommended</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select><div id="list">${shopList()}</div></section>`,
  '/wishlist': () => `<section><h1>Wishlist</h1>${gridOf(data.products.filter(p => liked(p.id)), 'Tap the heart on a design to save it here.')}</section>`,
  '/account': account,
  '/about': () => text('About', site.about),
  '/faq': () => `<section class="prose"><h1>Questions</h1>${pairs(site.faq).map(([a, b]) => `<details class="panel"><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join('')}</section>`,
  '/contact': () => `<section class="prose"><h1>Contact</h1><p>${esc(site.contactText)}</p>${contacts()}${site.address ? `<p>${esc(site.address)}</p>` : ''}</section>`,
  '/privacy': () => text('Privacy', site.privacy), '/terms': () => text('Terms', site.terms), '/refunds': () => text('Refunds', site.refund)
};

const logo = () => link(site.logo) ? `<img src="${link(site.logo)}" alt="${esc(site.name)}">` : `<strong>${esc(site.name)}</strong>`;
function shell(content) {
  const nav = pairs(site.nav).filter(n => link(n[1])).map(([a, b]) => `<a href="${link(b)}" class="${b === location.pathname ? 'on' : ''}">${esc(a)}</a>`).join('');
  const tabs = [['/', 'home', 'Home'], ['/shop', 'grid', 'Shop'], ['/wishlist', 'heart', 'Wishlist'], ['/account', 'user', 'Account']];
  return `<header><button class="round menu" data-menu aria-label="Menu">${icon('menu')}</button><a class="brand" href="/">${logo()}</a><nav>${nav}</nav>
  <div class="tools"><a class="round" href="/wishlist" aria-label="Wishlist">${icon('heart')}<i id="count">${me.wishlist.length || ''}</i></a><a class="round wide" href="/account" aria-label="Account">${icon('user')}</a></div></header>
  <main>${content}</main>
  <footer><div>${logo()}<p>${esc(site.tagline)}</p></div><div>${nav}</div><div><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/refunds">Refunds</a></div><div class="chips">${socials()}</div></footer>
  <div class="tabs">${tabs.map(([to, i, n]) => `<a href="${to}" class="${location.pathname === to ? 'on' : ''}">${icon(i)}<span>${n}</span></a>`).join('')}</div>`;
}

export function theme(s) {
  const r = document.documentElement.style;
  for (const [k, v] of Object.entries(s.colors || {})) if (/^#[0-9a-f]{6}$/i.test(v)) r.setProperty('--' + k, v);
}
function reveal() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .08 });
  $$('.reveal').forEach((el, i) => { el.style.transitionDelay = (i % 4) * 60 + 'ms'; io.observe(el); });
}
function render(move) {
  if (data.closed) { $('#app').innerHTML = `<section class="empty full">${logo()}<p>${esc(site.maintenanceText)}</p><div class="chips">${socials()}</div></section>`; return; }
  const path = location.pathname.replace(/(.)\/$/, '$1');
  const m = path.match(/^\/design\/(\d+)$/);
  $('#app').innerHTML = shell(m ? detail(Number(m[1])) : (routes[path] || notFound)());
  if ($('#sort')) $('#sort').value = filter.sort;
  if (move) { scrollTo(0, 0); $('main').classList.add('enter'); }
  reveal();
  const slides = $('.slides');
  if (slides) slides.onscroll = () => { const i = Math.round(slides.scrollLeft / slides.clientWidth); $$('.dots i').forEach((d, n) => d.classList.toggle('on', n === i)); };
  if ($('#google')) google();
}
export const go = to => { history.pushState({}, '', to); close(); render(true); };

function google() {
  const start = () => {
    window.google.accounts.id.initialize({ client_id: data.google, callback: async r => { try { await api('account/google', { credential: r.credential }); await refresh(); toast('Signed in'); } catch (e) { toast(e.message); } } });
    const el = $('#google'); if (el) window.google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill' });
  };
  if (window.google?.accounts) return start();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = start; document.head.append(s);
}
async function refresh() { me = await api('me'); render(); }

export function sheet(html, cls = '') {
  $('#layer').innerHTML = `<div class="scrim" data-close></div><div class="sheet ${cls}" role="dialog" aria-modal="true"><button class="round x" data-close aria-label="Close">${icon('close')}</button>${html}</div>`;
  document.body.classList.add('locked');
}
export function close() { $('#layer').innerHTML = ''; document.body.classList.remove('locked'); }

function orderForm(p) {
  sheet(`<h2>Order</h2><div class="row"><b>${esc(p.title)}</b><span>${money(p.price)}</span></div>
  <form data-form="order" data-id="${p.id}"><label>Your name<input name="name" required maxlength="80" autocomplete="name" value="${esc(me.user?.name || '')}"></label>
  <label>Phone number<input name="phone" type="tel" required maxlength="20" autocomplete="tel"></label><label>Instagram (optional)<input name="instagram" maxlength="60"></label>
  <label>Email (optional)<input name="email" type="email" maxlength="120"></label><label>Occasion<input name="occasion" maxlength="80" placeholder="Birthday"></label>
  <label>Needed by<input name="needed_on" type="date"></label><label>Tell us what you have in mind<textarea name="message" rows="4" maxlength="1500"></textarea></label><button class="btn">Send order</button></form>`);
}
function thanks(code, p) {
  sheet(`<div class="thanks"><div class="seal">${picture(p.image, p.title)}</div><h2>${esc(site.thanksTitle)}</h2><p>${esc(site.thanksText)}</p>
  <div class="row"><div><b>${esc(p.title)}</b><small>Order ${esc(code)}</small></div><span>${money(p.price)}</span></div><p class="muted">${esc(site.payment)}</p>${contacts()}
  <button class="btn ghost" data-close>Continue browsing</button></div>`, 'center');
}

const forms = {
  async order(v, f) { const p = data.products.find(x => x.id === +f.dataset.id); const { code } = await api('order', { ...v, product_id: p.id }); me = await api('me'); render(); thanks(code, p); },
  async review(v, f) { await api('review', { ...v, product_id: +f.dataset.id }); f.reset(); toast('Thank you. Your review will appear after approval.'); },
  async save(v) { const { code } = await api('account/save', v); await refresh(); sheet(`<h2>Your private code</h2><p class="code">${esc(code)}</p><p>Write it down or take a screenshot. It is shown only once.</p><button class="btn" data-close>Done</button>`, 'center'); },
  async restore(v) { await api('account/restore', v); await refresh(); toast('Welcome back'); }
};

function ripple(e) {
  const b = e.target.closest('.btn,.chip,.round,.tabs a');
  if (!b) return;
  const r = b.getBoundingClientRect(), s = document.createElement('span');
  s.className = 'ripple'; s.style.left = e.clientX - r.left + 'px'; s.style.top = e.clientY - r.top + 'px';
  b.append(s); setTimeout(() => s.remove(), 600);
}

async function start() {
  data = await api('bootstrap'); site = data.site; theme(site);
  if (!data.closed) me = await api('me').catch(() => me);
  document.addEventListener('pointerdown', ripple);
  document.addEventListener('keydown', e => e.key === 'Escape' && close());
  addEventListener('popstate', () => { close(); render(true); });
  document.addEventListener('input', e => { if (e.target.id === 'search') { filter.text = e.target.value; $('#list').innerHTML = shopList(); reveal(); } });
  document.addEventListener('change', e => { if (e.target.id === 'sort') { filter.sort = e.target.value; $('#list').innerHTML = shopList(); reveal(); } });
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-form]'); if (!f) return;
    e.preventDefault(); const b = $('button:not([type=button])', f); b.disabled = true; b.classList.add('busy');
    try { await forms[f.dataset.form](Object.fromEntries(new FormData(f)), f); } catch (err) { toast(err.message); }
    b.disabled = false; b.classList.remove('busy');
  });
  document.addEventListener('click', async e => {
    const t = e.target.closest('a,button,[data-close]'); if (!t) return;
    const d = t.dataset;
    if ('close' in d) return close();
    if (t.tagName === 'A') {
      const u = new URL(t.href);
      if (u.origin === location.origin && !t.target && !e.ctrlKey && !u.pathname.startsWith('/admin')) { e.preventDefault(); go(u.pathname); }
      return;
    }
    if ('menu' in d) return sheet(`<nav class="side">${pairs(site.nav).filter(n => link(n[1])).map(([a, b]) => `<a href="${link(b)}">${esc(a)}</a>`).join('')}<a href="/account">Account</a></nav>`, 'left');
    if ('cat' in d) { filter.cat = +d.cat; if (location.pathname !== '/shop') return go('/shop'); return render(); }
    if (d.order) return orderForm(data.products.find(p => p.id === +d.order));
    if (d.preview) {
      const p = data.products.find(x => x.id === +d.preview);
      return sheet(`<h2>${esc(p.title)}</h2><div class="phone"><iframe src="${link(p.preview_url)}" title="Preview" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe></div><div class="actions"><a class="btn ghost" href="${link(p.preview_url)}" target="_blank" rel="noopener">Open full screen</a><button class="btn" data-order="${p.id}">Order now</button></div>`, 'center tall');
    }
    if (d.like) {
      const id = +d.like, on = !liked(id);
      const set = v => {
        me.wishlist = me.wishlist.filter(x => x !== id); if (v) me.wishlist.push(id);
        $$(`[data-like="${id}"]`).forEach(h => { h.classList.toggle('on', v); h.setAttribute('aria-pressed', v); });
        $('#count').textContent = me.wishlist.length || '';
      };
      set(on);
      try { await api('wishlist', { id, on }); toast(on ? 'Saved to wishlist' : 'Removed from wishlist'); if (location.pathname === '/wishlist') render(); }
      catch (err) { set(!on); toast(err.message); }
    }
    if ('logout' in d) { await api('account/logout', {}); await refresh(); }
  });
  render(true);
}

if (location.pathname.startsWith('/admin')) import('/admin.js').then(m => m.admin()).catch(() => toast('Could not load admin'));
else start().catch(e => { $('#app').innerHTML = `<section class="empty full"><h2>We could not load the site</h2><p>${esc(e.message)}</p><a class="btn" href="/">Try again</a></section>`; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
