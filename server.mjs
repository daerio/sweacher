import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DUMMY_HASH,
  hashPassword,
  hashSessionToken,
  openDatabase,
  verifyPassword,
} from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3002);
const rawBasePath = (process.env.BASE_PATH || '').trim();
const BASE_PATH = rawBasePath
  ? `/${rawBasePath.replace(/^\/+|\/+$/g, '')}`
  : '';
const COOKIE_PATH = BASE_PATH ? `${BASE_PATH}/` : '/';
const COOKIE_NAME = 'swe_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_STATE_BYTES = 256 * 1024;
const MAX_AUTH_BYTES = 8 * 1024;

// Simple in-memory login rate limiter (10 attempts / 15 min per client IP)
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 10;
const loginAttempts = new Map();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const db = openDatabase();

function cleanupExpiredSessions() {
  try {
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  } catch (err) {
    console.error('Session cleanup error:', err.message);
  }
}
cleanupExpiredSessions();
setInterval(cleanupExpiredSessions, 60 * 60 * 1000).unref();

function cleanupRateLimiter() {
  const now = Date.now();
  for (const [ip, entry] of loginAttempts.entries()) {
    if (entry.resetAt <= now) loginAttempts.delete(ip);
  }
}
setInterval(cleanupRateLimiter, 10 * 60 * 1000).unref();

function getClientIp(req) {
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) return { allowed: true };
  if (entry.count >= RATE_MAX_ATTEMPTS) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true };
}

function recordFailedLogin(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedLogins(ip) {
  loginAttempts.delete(ip);
}

function isHttpsRequest(req) {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  return Boolean(req.socket.encrypted);
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function buildCookieHeader(token, maxAgeSec, secure) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    `Path=${COOKIE_PATH}`,
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

function sendRedirect(res, location) {
  res.writeHead(302, {
    Location: location,
    'Cache-Control': 'no-store',
  });
  res.end();
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (!raw) return resolve({});
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return true; // non-browser or same-origin without Origin header
  try {
    const u = new URL(origin);
    return u.host === host;
  } catch {
    return false;
  }
}

function getAuthenticatedSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token || token.length < 16) return null;
  const tokenHash = hashSessionToken(token);
  const row = db
    .prepare(
      `SELECT s.token_hash, s.expires_at, u.id, u.username, u.display_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);
  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return {
    tokenHash: row.token_hash,
    user: {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
    },
  };
}

function serveStaticFile(res, relPath, cacheControl = 'private, no-cache') {
  const resolved = path.resolve(PUBLIC_DIR, `.${relPath}`);
  if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== PUBLIC_DIR) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }
  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }
  if (!stat.isFile()) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }
  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(resolved).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    let pathname = reqUrl.pathname;

    if (BASE_PATH) {
      if (pathname === BASE_PATH) {
        sendRedirect(res, `${BASE_PATH}/`);
        return;
      }
      if (!pathname.startsWith(`${BASE_PATH}/`)) {
        sendJson(res, 404, { error: 'Not found' });
        return;
      }
    }

    const subPath = BASE_PATH ? pathname.slice(BASE_PATH.length) : pathname; // starts with '/'
    const method = (req.method || 'GET').toUpperCase();
    const session = getAuthenticatedSession(req);

    // ── Public unauthenticated routes ─────────────────────
    if (method === 'GET' && subPath === '/login') {
      if (session) {
        sendRedirect(res, `${BASE_PATH}/`);
        return;
      }
      serveStaticFile(res, '/login.html', 'no-store');
      return;
    }

    if (method === 'GET' && (subPath === '/styles.css' || subPath === '/js/login.js')) {
      serveStaticFile(res, subPath, 'public, max-age=300');
      return;
    }

    if (method === 'GET' && subPath === '/api/me') {
      if (!session) {
        sendJson(res, 401, { authenticated: false });
        return;
      }
      sendJson(res, 200, { authenticated: true, user: session.user });
      return;
    }

    if (method === 'POST' && subPath === '/api/login') {
      if (!isSameOrigin(req)) {
        sendJson(res, 403, { error: 'Cross-origin request denied' });
        return;
      }
      const ip = getClientIp(req);
      const limit = checkRateLimit(ip);
      if (!limit.allowed) {
        sendJson(
          res,
          429,
          { error: 'Too many login attempts. Please wait a few minutes.' },
          { 'Retry-After': String(limit.retryAfterSec) }
        );
        return;
      }

      const body = await readJsonBody(req, MAX_AUTH_BYTES);
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      const userRow = username
        ? db
            .prepare('SELECT id, username, display_name, password_hash FROM users WHERE username = ?')
            .get(username)
        : null;

      const valid = userRow
        ? verifyPassword(password, userRow.password_hash)
        : (verifyPassword(password, DUMMY_HASH), false);

      if (!userRow || !valid) {
        recordFailedLogin(ip);
        sendJson(res, 401, { error: 'Invalid username or password.' });
        return;
      }

      clearFailedLogins(ip);
      const rawToken = crypto.randomBytes(32).toString('base64url');
      const tokenHash = hashSessionToken(rawToken);
      const now = Date.now();
      db.prepare(
        'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
      ).run(tokenHash, userRow.id, now, now + SESSION_TTL_MS);

      const cookie = buildCookieHeader(rawToken, Math.floor(SESSION_TTL_MS / 1000), isHttpsRequest(req));
      sendJson(
        res,
        200,
        {
          ok: true,
          user: {
            id: userRow.id,
            username: userRow.username,
            displayName: userRow.display_name,
          },
        },
        { 'Set-Cookie': cookie }
      );
      return;
    }

    // ── Everything below requires authentication ──────────
    if (!session) {
      if (method === 'GET' && (subPath === '/' || subPath === '/index.html')) {
        sendRedirect(res, `${BASE_PATH}/login`);
        return;
      }
      sendJson(res, 401, { error: 'Authentication required' });
      return;
    }

    if (method === 'POST' && subPath === '/api/logout') {
      if (!isSameOrigin(req)) {
        sendJson(res, 403, { error: 'Cross-origin request denied' });
        return;
      }
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(session.tokenHash);
      const clearCookie = buildCookieHeader('', 0, isHttpsRequest(req));
      sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearCookie });
      return;
    }

    if (method === 'GET' && subPath === '/api/state') {
      const row = db
        .prepare('SELECT state_json, updated_at FROM user_state WHERE user_id = ?')
        .get(session.user.id);
      if (!row) {
        sendJson(res, 200, { state: null, updatedAt: null });
        return;
      }
      sendJson(res, 200, {
        state: JSON.parse(row.state_json),
        updatedAt: row.updated_at,
      });
      return;
    }

    if (method === 'PUT' && subPath === '/api/state') {
      if (!isSameOrigin(req)) {
        sendJson(res, 403, { error: 'Cross-origin request denied' });
        return;
      }
      const body = await readJsonBody(req, MAX_STATE_BYTES);
      const stateObj = body && typeof body === 'object' && body.state !== undefined ? body.state : body;
      if (!stateObj || typeof stateObj !== 'object' || Array.isArray(stateObj)) {
        sendJson(res, 400, { error: 'Invalid state object' });
        return;
      }
      const serialized = JSON.stringify(stateObj);
      const nowIso = new Date().toISOString();
      db.prepare(
        `INSERT INTO user_state (user_id, state_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`
      ).run(session.user.id, serialized, nowIso);
      sendJson(res, 200, { ok: true, updatedAt: nowIso });
      return;
    }

    if (method === 'POST' && subPath === '/api/password') {
      if (!isSameOrigin(req)) {
        sendJson(res, 403, { error: 'Cross-origin request denied' });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BYTES);
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (newPassword.length < 8) {
        sendJson(res, 400, { error: 'New password must be at least 8 characters.' });
        return;
      }
      const userRow = db
        .prepare('SELECT password_hash FROM users WHERE id = ?')
        .get(session.user.id);
      if (!userRow || !verifyPassword(currentPassword, userRow.password_hash)) {
        sendJson(res, 400, { error: 'Current password is incorrect.' });
        return;
      }
      const newHash = hashPassword(newPassword);
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
        newHash,
        new Date().toISOString(),
        session.user.id
      );
      // Invalidate all other sessions for this user
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(
        session.user.id,
        session.tokenHash
      );
      sendJson(res, 200, { ok: true });
      return;
    }

    // Authenticated static files
    if (method === 'GET') {
      const target = subPath === '/' ? '/index.html' : subPath;
      serveStaticFile(res, target, 'private, no-cache');
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    const status = err && Number.isInteger(err.status) ? err.status : 500;
    if (status >= 500) console.error('Server error:', err);
    sendJson(res, status, { error: status >= 500 ? 'Internal server error' : err.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Swedish Grammar server listening on http://${HOST}:${PORT}${BASE_PATH}/`);
});
