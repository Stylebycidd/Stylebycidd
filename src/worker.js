/* StyleByCidd API: admin login and products.
   Secrets (set in Cloudflare, never in code): SETUP_TOKEN, SECRET_KEY */
import schema from "./schema.sql";

const COOKIE = "__Host-sbc";
const SESSION_SECONDS = 8 * 60 * 60;
const WINDOW_SECONDS = 15 * 60;
const MAX_FAILS_PER_IP = 5;

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const sha256 = async (text) => hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
const now = () => Math.floor(Date.now() / 1000);

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

/* Compare without leaking how many characters matched. */
function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });
const fail = (message, status = 400) => json({ error: message }, status);

async function readSession(request, env) {
  const match = (request.headers.get("Cookie") || "").match(new RegExp(COOKIE + "=([a-f0-9]{64})"));
  if (!match) return null;
  const hash = await sha256(match[1]);
  try {
    const row = await env.DB.prepare("SELECT token_hash FROM sessions WHERE token_hash = ? AND expires_at > ?").bind(hash, now()).first();
    return row ? hash : null;
  } catch {
    return null; // tables not created yet
  }
}

const sessionCookie = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;

async function startSession(env) {
  const token = random();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now()),
    env.DB.prepare("INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)").bind(await sha256(token), now() + SESSION_SECONDS),
  ]);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(token, SESSION_SECONDS) });
}

async function tooManyAttempts(env, ip) {
  await env.DB.prepare("DELETE FROM login_attempts WHERE at < ?").bind(now() - WINDOW_SECONDS).run();
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE ip_hash = ?").bind(ip).first();
  return row.n >= MAX_FAILS_PER_IP;
}
const recordFail = (env, ip) => env.DB.prepare("INSERT INTO login_attempts (ip_hash, at) VALUES (?, ?)").bind(ip, now()).run();

/* The browser sends "key": the password after 600,000 rounds of PBKDF2. */
const validCredentials = (b) =>
  typeof b.username === "string" && /^[a-z0-9_.-]{3,30}$/.test(b.username) &&
  typeof b.key === "string" && /^[a-f0-9]{64}$/.test(b.key);

const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

function cleanProduct(b) {
  const p = {
    name: text(b.name, 80),
    category: text(b.category, 40),
    description: text(b.description, 600),
    price: text(b.price, 40),
    preview_url: text(b.preview_url, 300),
    available: b.available ? 1 : 0,
    featured: b.featured ? 1 : 0,
  };
  if (!p.name) return { error: "Product name is required." };
  if (p.preview_url && !/^https:\/\/[^\s"'<>]+$/.test(p.preview_url)) return { error: "Preview link must start with https://" };
  return { values: Object.values(p) };
}

async function api(request, env, path) {
  const method = request.method;

  if (method === "GET" && path === "/api/products") {
    try {
      const { results } = await env.DB.prepare("SELECT * FROM products WHERE featured = 1 AND available = 1 ORDER BY id DESC LIMIT 12").all();
      return json({ products: results });
    } catch {
      return json({ products: [] });
    }
  }

  /* Changes must come from this website and be sent as JSON. */
  let body = {};
  if (method !== "GET") {
    if (request.headers.get("Origin") !== new URL(request.url).origin) return fail("Request blocked.", 403);
    if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return fail("Send JSON.", 415);
    const raw = await request.text();
    if (raw.length > 5000) return fail("Too much data.", 413);
    try { body = JSON.parse(raw) || {}; } catch { return fail("Invalid data."); }
  }

  if (method === "POST" && (path === "/api/setup" || path === "/api/login")) {
    if (!env.SECRET_KEY || env.SECRET_KEY.length < 16) return fail("SECRET_KEY is missing or shorter than 16 characters.", 500);
    const setup = path === "/api/setup";
    if (setup) {
      const statements = schema.split(";").map((s) => s.trim()).filter(Boolean);
      await env.DB.batch(statements.map((s) => env.DB.prepare(s)));
    }
    const ip = await hmac(env.SECRET_KEY, request.headers.get("CF-Connecting-IP") || "local");
    let admin;
    try {
      if (await tooManyAttempts(env, ip)) return fail("Too many tries. Wait 15 minutes.", 429);
      admin = await env.DB.prepare("SELECT * FROM admins WHERE id = 1").first();
    } catch {
      return fail("Finish first-time setup before signing in.", 409);
    }
    if (!validCredentials(body)) return fail("Check your username and password.");

    if (setup) {
      if (admin) return fail("An admin account already exists. Sign in instead.", 409);
      if (!env.SETUP_TOKEN || env.SETUP_TOKEN.length < 16) return fail("SETUP_TOKEN is missing or shorter than 16 characters.", 500);
      if (!same(await sha256(String(body.token || "")), await sha256(env.SETUP_TOKEN))) {
        await recordFail(env, ip);
        return fail("Wrong setup code.", 403);
      }
      const salt = random();
      await env.DB.prepare("INSERT INTO admins (id, username, salt, password_hash) VALUES (1, ?, ?, ?)")
        .bind(body.username, salt, await hmac(env.SECRET_KEY, salt + body.key)).run();
      return startSession(env);
    }

    const hash = await hmac(env.SECRET_KEY, (admin ? admin.salt : "") + body.key);
    if (!admin || body.username !== admin.username || !same(hash, admin.password_hash)) {
      await recordFail(env, ip);
      return fail("Wrong username or password.", 401);
    }
    return startSession(env);
  }

  /* Everything below needs a signed-in admin. */
  const session = await readSession(request, env);
  if (!session) return fail("Please sign in.", 401);

  if (method === "POST" && path === "/api/logout") {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(session).run();
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
  }

  if (path === "/api/admin/products") {
    if (method === "GET") {
      const { results } = await env.DB.prepare("SELECT * FROM products ORDER BY id DESC").all();
      return json({ products: results });
    }
    if (method === "POST") {
      const p = cleanProduct(body);
      if (p.error) return fail(p.error);
      await env.DB.prepare("INSERT INTO products (name, category, description, price, preview_url, available, featured) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(...p.values).run();
      return json({ ok: true }, 201);
    }
  }

  const one = path.match(/^\/api\/admin\/products\/(\d+)$/);
  if (one && method === "PUT") {
    const p = cleanProduct(body);
    if (p.error) return fail(p.error);
    await env.DB.prepare("UPDATE products SET name = ?, category = ?, description = ?, price = ?, preview_url = ?, available = ?, featured = ? WHERE id = ?")
      .bind(...p.values, Number(one[1])).run();
    return json({ ok: true });
  }
  if (one && method === "DELETE") {
    await env.DB.prepare("DELETE FROM products WHERE id = ?").bind(Number(one[1])).run();
    return json({ ok: true });
  }

  return fail("Not found.", 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await api(request, env, url.pathname);
      } catch (error) {
        console.error(error);
        return fail("Something went wrong on the server.", 500);
      }
    }
    if (url.pathname === "/admin" || url.pathname === "/admin.html") {
      if (!(await readSession(request, env))) return Response.redirect(url.origin + "/admin-login", 302);
      const page = await env.ASSETS.fetch(request);
      const response = new Response(page.body, page);
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("X-Frame-Options", "DENY");
      return response;
    }
    return env.ASSETS.fetch(request);
  },
};
