// StyleByCidd API and page server
const DEFAULTS = {
  name: 'StyleByCidd', tagline: "We make what you'll love", logo: '', favicon: '', currency: '₹',
  colors: { bg: '#F8F5F1', surface: '#FFFFFF', ink: '#241F26', accent: '#4A2F4E' },
  heroEyebrow: 'Custom wish websites', heroTitle: 'A website made for one special person',
  heroText: 'Personalised pages for birthdays, anniversaries and the moments worth keeping.',
  heroButton: 'Explore designs', heroImages: '',
  sections: 'categories\nfeatured\nsteps\nreviews\nbanner',
  stepsTitle: 'How it works',
  steps: 'Choose a design | Browse and preview it live.\nShare your details | Names, photos and your message.\nReceive your link | We build it and send it to you.',
  bannerTitle: 'Have something else in mind?', bannerText: 'Tell us the occasion and we will design around it.',
  nav: 'Home | /\nShop | /shop\nAbout | /about\nFAQ | /faq\nContact | /contact',
  about: 'StyleByCidd designs personalised websites that turn a greeting into an experience.',
  faq: 'How do I order? | Choose a design and send the order form.\nHow do I pay? | We share payment details after confirming your order.',
  privacy: 'We collect only the details needed to handle your order and keep your wishlist.',
  terms: 'Orders begin once details and payment are confirmed.',
  refund: 'Contact us about any problem with your order.',
  contactText: 'Questions or a custom idea? Reach us here.', phone: '', email: '', whatsapp: '', address: '',
  instagram: '', youtube: '', facebook: '', pinterest: '',
  payment: 'We will contact you to confirm your order and share payment details.',
  thanksTitle: 'Thank you', thanksText: 'Your order is with us. We will be in touch shortly.',
  seoTitle: 'StyleByCidd | Custom wish websites', seoDescription: 'Personalised websites for birthdays and special occasions.', seoImage: '',
  maintenance: false, maintenanceText: 'We are refreshing the studio. Please visit again soon.'
};
const PRODUCT = ['category_id','title','summary','description','features','price','old_price','image','gallery','preview_url','accent','badge','featured','active','sort'];
const NUMERIC = ['price','old_price','featured','active','sort'];
const STATUSES = ['new','contacted','paid','in progress','delivered','cancelled'];

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
class Fail extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const clean = (v, max = 200) => String(v ?? '').trim().slice(0, max);
async function pbkdf2(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 20000 }, key, 256));
}
const q = (env, sql, ...a) => env.DB.prepare(sql).bind(...a);
const all = async (env, sql, ...a) => (await q(env, sql, ...a).all()).results;
const one = (env, sql, ...a) => q(env, sql, ...a).first();
const run = (env, sql, ...a) => q(env, sql, ...a).run();

async function limit(env, req, name, max, seconds) {
  const key = name + ':' + await sha(req.headers.get('cf-connecting-ip') || 'local');
  const now = Math.floor(Date.now() / 1000);
  await run(env, 'DELETE FROM hits WHERE at < ?', now - 86400);
  const { n } = await one(env, 'SELECT COUNT(*) n FROM hits WHERE key = ? AND at > ?', key, now - seconds);
  if (n >= max) throw new Fail('Too many attempts. Please try again later.', 429);
  await run(env, 'INSERT INTO hits (key, at) VALUES (?, ?)', key, now);
}
async function settings(env) {
  const row = await one(env, "SELECT value FROM settings WHERE key = 'site'");
  const saved = JSON.parse(row?.value || '{}');
  return { ...DEFAULTS, ...saved, colors: { ...DEFAULTS.colors, ...saved.colors } };
}
const cookies = req => Object.fromEntries((req.headers.get('cookie') || '').split(/;\s*/).filter(Boolean).map(c => c.split('=')));
const cookie = (name, value, age, req) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;
async function session(env, req, name) {
  const t = cookies(req)[name];
  return t ? one(env, 'SELECT * FROM sessions WHERE token = ? AND expires > ?', await sha(t), Date.now()) : null;
}
async function startSession(env, req, name, column, id, days, headers) {
  const t = random(32);
  await run(env, `INSERT INTO sessions (token, ${column}, expires) VALUES (?, ?, ?)`, await sha(t), id, Date.now() + days * 864e5);
  headers.append('set-cookie', cookie(name, t, days * 86400, req));
}
async function visitor(env, req, headers) {
  const s = await session(env, req, 'sid');
  if (s?.user_id) return s.user_id;
  await limit(env, req, 'guest', 30, 3600);
  const { meta } = await run(env, "INSERT INTO users (name) VALUES ('')");
  await startSession(env, req, 'sid', 'user_id', meta.last_row_id, 365, headers);
  return meta.last_row_id;
}
async function merge(env, from, to) {
  if (!from || from === to) return;
  const u = await one(env, 'SELECT google_id, code_hash FROM users WHERE id = ?', from);
  if (!u || u.google_id || u.code_hash) return; // never absorb a saved account
  await run(env, 'INSERT OR IGNORE INTO wishlist (user_id, product_id) SELECT ?, product_id FROM wishlist WHERE user_id = ?', to, from);
  await run(env, 'UPDATE orders SET user_id = ? WHERE user_id = ?', to, from);
  await run(env, 'UPDATE reviews SET user_id = ? WHERE user_id = ?', to, from);
  await run(env, 'DELETE FROM users WHERE id = ?', from);
}

async function publicApi(env, req, path, body, headers) {
  const site = await settings(env);
  const admin = !!(await session(env, req, 'aid'));
  const closed = site.maintenance && !admin;

  if (path === 'bootstrap') {
    const base = { site, google: env.GOOGLE_CLIENT_ID || '' };
    if (closed) return { ...base, closed: true };
    return {
      ...base,
      categories: await all(env, 'SELECT * FROM categories ORDER BY sort, name'),
      products: await all(env, "SELECT p.*, ROUND(AVG(r.rating),1) rating, COUNT(r.id) reviews FROM products p LEFT JOIN reviews r ON r.product_id = p.id AND r.status = 'approved' WHERE p.active = 1 GROUP BY p.id ORDER BY p.sort, p.id DESC"),
      reviews: await all(env, "SELECT r.id, r.product_id, r.name, r.rating, r.body, r.created_at, p.title product FROM reviews r LEFT JOIN products p ON p.id = r.product_id WHERE r.status = 'approved' ORDER BY r.id DESC LIMIT 60")
    };
  }
  if (path === 'me') {
    const s = await session(env, req, 'sid');
    if (!s) return { user: null, wishlist: [], orders: [] };
    const u = await one(env, 'SELECT name, email, google_id, code_hash FROM users WHERE id = ?', s.user_id);
    return {
      user: { name: u.name, email: u.email, saved: !!(u.google_id || u.code_hash) },
      wishlist: (await all(env, 'SELECT product_id FROM wishlist WHERE user_id = ?', s.user_id)).map(r => r.product_id),
      orders: await all(env, 'SELECT code, product_title, price, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC', s.user_id)
    };
  }
  if (req.method !== 'POST') throw new Fail('Not found', 404);
  if (closed) throw new Fail(site.maintenanceText, 503);

  if (path === 'wishlist') {
    const id = Number(body.id);
    if (!await one(env, 'SELECT 1 FROM products WHERE id = ?', id)) throw new Fail('Design not found', 404);
    const user = await visitor(env, req, headers);
    if (body.on) await run(env, 'INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)', user, id);
    else await run(env, 'DELETE FROM wishlist WHERE user_id = ? AND product_id = ?', user, id);
    return { ok: true };
  }
  if (path === 'order') {
    await limit(env, req, 'order', 8, 3600);
    const p = await one(env, 'SELECT * FROM products WHERE id = ? AND active = 1', Number(body.product_id));
    if (!p) throw new Fail('This design is no longer available');
    const name = clean(body.name, 80), phone = clean(body.phone, 20);
    if (!name) throw new Fail('Please enter your name');
    if (phone.replace(/\D/g, '').length < 8) throw new Fail('Please enter a valid phone number');
    const user = await visitor(env, req, headers);
    const code = 'SC-' + random(4).toUpperCase();
    await run(env, 'INSERT INTO orders (code,user_id,product_id,product_title,price,name,phone,instagram,email,occasion,needed_on,message) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      code, user, p.id, p.title, p.price, name, phone, clean(body.instagram, 60), clean(body.email, 120), clean(body.occasion, 80), clean(body.needed_on, 20), clean(body.message, 1500));
    return { code };
  }
  if (path === 'review') {
    await limit(env, req, 'review', 4, 3600);
    const name = clean(body.name, 60), text = clean(body.body, 700), rating = Math.round(Number(body.rating));
    if (!name || !text || !(rating >= 1 && rating <= 5)) throw new Fail('Please add your name, a rating and a few words');
    const p = await one(env, 'SELECT id FROM products WHERE id = ?', Number(body.product_id));
    if (!p) throw new Fail('Design not found', 404);
    await run(env, 'INSERT INTO reviews (product_id,user_id,name,rating,body) VALUES (?,?,?,?,?)', p.id, await visitor(env, req, headers), name, rating, text);
    return { ok: true };
  }
  if (path === 'account/save') {
    const user = await visitor(env, req, headers);
    const code = random(8).toUpperCase().match(/.{4}/g).join('-');
    await run(env, 'UPDATE users SET name = ?, code_hash = ? WHERE id = ?', clean(body.name, 60), await sha(code), user);
    return { code };
  }
  if (path === 'account/restore') {
    await limit(env, req, 'restore', 8, 900);
    const u = await one(env, 'SELECT id FROM users WHERE code_hash = ?', await sha(clean(body.code, 30).toUpperCase()));
    if (!u) throw new Fail('That code was not recognised');
    const old = await session(env, req, 'sid');
    await merge(env, old?.user_id, u.id);
    await startSession(env, req, 'sid', 'user_id', u.id, 365, headers);
    return { ok: true };
  }
  if (path === 'account/google') {
    if (!env.GOOGLE_CLIENT_ID) throw new Fail('Google sign-in is not set up');
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(clean(body.credential, 4000)));
    const g = await r.json();
    if (!r.ok || g.aud !== env.GOOGLE_CLIENT_ID || String(g.email_verified) !== 'true') throw new Fail('Google sign-in failed', 401);
    const old = (await session(env, req, 'sid'))?.user_id;
    let u = await one(env, 'SELECT id FROM users WHERE google_id = ?', g.sub);
    if (!u) {
      const guest = old && await one(env, 'SELECT id FROM users WHERE id = ? AND google_id IS NULL', old);
      u = guest || { id: (await run(env, "INSERT INTO users (name) VALUES ('')")).meta.last_row_id };
      await run(env, 'UPDATE users SET google_id = ?, email = ?, name = ? WHERE id = ?', g.sub, g.email, clean(g.name, 60), u.id);
    } else await merge(env, old, u.id);
    await startSession(env, req, 'sid', 'user_id', u.id, 365, headers);
    return { ok: true };
  }
  if (path === 'account/logout') {
    const t = cookies(req).sid;
    if (t) await run(env, 'DELETE FROM sessions WHERE token = ?', await sha(t));
    headers.append('set-cookie', cookie('sid', '', 0, req));
    return { ok: true };
  }
  throw new Fail('Not found', 404);
}

async function adminApi(env, req, path, body, headers) {
  const method = req.method;
  if (path === 'status') return { setup: !(await one(env, 'SELECT 1 FROM admins')), loggedIn: !!(await session(env, req, 'aid')) };
  if (path === 'setup' && method === 'POST') {
    await limit(env, req, 'setup', 5, 900);
    if (await one(env, 'SELECT 1 FROM admins')) throw new Fail('Setup is already complete', 403);
    if (!env.SETUP_KEY || body.key !== env.SETUP_KEY) throw new Fail('Wrong setup key', 403);
    const username = clean(body.username, 40), password = String(body.password || '');
    if (!username || password.length < 10) throw new Fail('Use a username and a password of 10 or more characters');
    const salt = random(16);
    const { meta } = await run(env, 'INSERT INTO admins (username, hash, salt) VALUES (?,?,?)', username, await pbkdf2(password, salt), salt);
    await startSession(env, req, 'aid', 'admin_id', meta.last_row_id, 7, headers);
    return { ok: true };
  }
  if (path === 'login' && method === 'POST') {
    await limit(env, req, 'login', 8, 900);
    const a = await one(env, 'SELECT * FROM admins WHERE username = ?', clean(body.username, 40));
    if (!a || await pbkdf2(String(body.password || ''), a.salt) !== a.hash) throw new Fail('Wrong username or password', 401);
    await startSession(env, req, 'aid', 'admin_id', a.id, 7, headers);
    return { ok: true };
  }

  const s = await session(env, req, 'aid');
  if (!s) throw new Fail('Please sign in', 401);
  const [what, id] = path.split('/');

  if (what === 'logout') {
    await run(env, 'DELETE FROM sessions WHERE token = ?', s.token);
    headers.append('set-cookie', cookie('aid', '', 0, req));
    return { ok: true };
  }
  if (what === 'password' && method === 'POST') {
    const a = await one(env, 'SELECT * FROM admins WHERE id = ?', s.admin_id);
    if (await pbkdf2(String(body.current || ''), a.salt) !== a.hash) throw new Fail('Current password is wrong');
    if (String(body.password || '').length < 10) throw new Fail('Use 10 or more characters');
    const salt = random(16);
    await run(env, 'UPDATE admins SET hash = ?, salt = ? WHERE id = ?', await pbkdf2(body.password, salt), salt, a.id);
    await run(env, 'DELETE FROM sessions WHERE admin_id = ? AND token <> ?', a.id, s.token);
    return { ok: true };
  }
  if (what === 'overview') return {
    counts: await one(env, "SELECT (SELECT COUNT(*) FROM products) products, (SELECT COUNT(*) FROM orders) orders, (SELECT COUNT(*) FROM orders WHERE status='new') fresh, (SELECT COUNT(*) FROM reviews WHERE status='pending') pending, (SELECT COALESCE(SUM(price),0) FROM orders WHERE status IN ('paid','in progress','delivered')) revenue"),
    recent: await all(env, 'SELECT * FROM orders ORDER BY id DESC LIMIT 5')
  };
  if (what === 'settings') {
    if (method === 'PUT') {
      const next = await settings(env);
      for (const k of Object.keys(DEFAULTS)) if (k in body) next[k] = body[k];
      await run(env, "INSERT INTO settings (key, value) VALUES ('site', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(next));
    }
    return settings(env);
  }
  if (what === 'products' || what === 'categories') {
    const fields = what === 'products' ? PRODUCT : ['name', 'sort'];
    if (method === 'GET') return all(env, `SELECT * FROM ${what} ORDER BY sort, id DESC`);
    if (method === 'DELETE') { await run(env, `DELETE FROM ${what} WHERE id = ?`, Number(id)); return { ok: true }; }
    const values = fields.map(f => f === 'category_id' ? Number(body[f]) || null : NUMERIC.includes(f) ? Math.max(0, Math.round(Number(body[f]) || 0)) : clean(body[f], 4000));
    if (!clean(body.title ?? body.name)) throw new Fail('A name is required');
    if (method === 'PUT') await run(env, `UPDATE ${what} SET ${fields.map(f => f + ' = ?')} WHERE id = ?`, ...values, Number(id));
    else await run(env, `INSERT INTO ${what} (${fields}) VALUES (${fields.map(() => '?')})`, ...values);
    return { ok: true };
  }
  if (what === 'orders') {
    if (method === 'GET') return all(env, 'SELECT * FROM orders ORDER BY id DESC LIMIT 500');
    if (method === 'DELETE') await run(env, 'DELETE FROM orders WHERE id = ?', Number(id));
    else {
      if (!STATUSES.includes(body.status)) throw new Fail('Unknown status');
      await run(env, 'UPDATE orders SET status = ?, note = ? WHERE id = ?', body.status, clean(body.note, 1000), Number(id));
    }
    return { ok: true };
  }
  if (what === 'reviews') {
    if (method === 'GET') return all(env, 'SELECT r.*, p.title product FROM reviews r LEFT JOIN products p ON p.id = r.product_id ORDER BY r.id DESC LIMIT 500');
    if (method === 'DELETE') await run(env, 'DELETE FROM reviews WHERE id = ?', Number(id));
    else await run(env, 'UPDATE reviews SET status = ? WHERE id = ?', body.status === 'approved' ? 'approved' : 'pending', Number(id));
    return { ok: true };
  }
  if (what === 'images') {
    if (method === 'GET') return all(env, 'SELECT key, created_at FROM images ORDER BY created_at DESC, rowid DESC LIMIT 200');
    if (method === 'DELETE') {
      if (env.IMAGES) await env.IMAGES.delete(id);
      await run(env, 'DELETE FROM images WHERE key = ?', id);
      return { ok: true };
    }
  }
  throw new Fail('Not found', 404);
}

async function upload(env, req) {
  if (!(await session(env, req, 'aid'))) throw new Fail('Please sign in', 401);
  const type = req.headers.get('content-type');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) throw new Fail('Use a JPG, PNG or WebP image');
  const data = await req.arrayBuffer();
  const max = env.IMAGES ? 4e6 : 9e5;
  if (!data.byteLength || data.byteLength > max) throw new Fail('Image is too large');
  const key = random(12) + '.' + type.split('/')[1];
  if (env.IMAGES) await env.IMAGES.put(key, data, { httpMetadata: { contentType: type } });
  await run(env, 'INSERT INTO images (key, type, data) VALUES (?,?,?)', key, type, env.IMAGES ? null : data);
  return { url: '/img/' + key };
}

async function image(env, key) {
  const row = await one(env, 'SELECT type, data FROM images WHERE key = ?', key);
  if (!row) return new Response('Not found', { status: 404 });
  const body = row.data ? new Uint8Array(row.data) : (await env.IMAGES?.get(key))?.body;
  if (!body) return new Response('Not found', { status: 404 });
  return new Response(body, { headers: { 'content-type': row.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
async function page(env, req, url) {
  const res = await env.ASSETS.fetch(new Request(new URL('/', url)));
  let html = await res.text(), title = DEFAULTS.seoTitle, desc = DEFAULTS.seoDescription, img = '', icon = '/assets/icon.svg', status = 200;
  try {
    const site = await settings(env);
    title = site.seoTitle; desc = site.seoDescription; img = site.seoImage; icon = site.favicon || icon;
    const m = url.pathname.match(/^\/design\/(\d+)$/);
    if (m && !site.maintenance) {
      const p = await one(env, 'SELECT title, summary, image FROM products WHERE id = ? AND active = 1', Number(m[1]));
      if (p) { title = `${p.title} | ${site.name}`; desc = p.summary || desc; img = p.image || img; }
      else status = 404;
    }
  } catch (e) { console.error(e); }
  const abs = img ? new URL(img, url).href : '';
  html = html.replace(/<title>.*<\/title>/, () => `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(abs)}"><link rel="canonical" href="${esc(url.origin + url.pathname)}"><link rel="icon" href="${esc(icon)}">${url.pathname.startsWith('/admin') ? '<meta name="robots" content="noindex">' : ''}`);
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-frame-options': 'SAMEORIGIN', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname;
    try {
      if (path.startsWith('/api/')) {
        const writing = req.method !== 'GET';
        if (writing && req.headers.get('origin') !== url.origin) throw new Fail('Request blocked', 403);
        if (path === '/api/admin/upload' && req.method === 'POST') return json(await upload(env, req));
        let body = {};
        if (req.method === 'POST' || req.method === 'PUT') {
          const text = await req.text();
          if (text.length > 60000) throw new Fail('Too much data', 413);
          try { body = JSON.parse(text || '{}') || {}; } catch { throw new Fail('Invalid request'); }
        }
        const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' });
        const rest = path.slice(5);
        const data = rest.startsWith('admin/') ? await adminApi(env, req, rest.slice(6), body, headers) : await publicApi(env, req, rest, body, headers);
        return new Response(JSON.stringify(data), { headers });
      }
      if (path.startsWith('/img/')) return image(env, path.slice(5));
      if (path === '/robots.txt') return new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api\nSitemap: ${url.origin}/sitemap.xml\n`);
      if (path === '/sitemap.xml') {
        const ids = await all(env, 'SELECT id FROM products WHERE active = 1');
        const paths = ['/', '/shop', '/about', '/faq', '/contact', ...ids.map(p => '/design/' + p.id)];
        return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p => `<url><loc>${url.origin}${p}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
      }
      if (/\.[a-z0-9]+$/i.test(path) && path !== '/index.html') return env.ASSETS.fetch(req);
      return page(env, req, url);
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong. Check that the database is set up.' }, 500);
    }
  }
};
