import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

export const SESSION_COOKIE_NAME = 'tv_session';

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64').toString('utf8');
}

export function createSessionJwt(userId, rawToken, ttlHours = env.SESSION_TTL_HOURS) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: userId,
      jti: rawToken,
      iat: nowSec,
      exp: nowSec + Math.max(60, Math.floor(ttlHours * 3600)),
    })
  );
  const signingInput = `${header}.${payload}`;
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', env.SESSION_SECRET).update(signingInput).digest()
  );
  return `${signingInput}.${signature}`;
}

export function verifySessionJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  try {
    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', env.SESSION_SECRET).update(signingInput).digest()
    );
    const actualBuf = Buffer.from(sigB64, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
      return null;
    }

    const header = JSON.parse(base64UrlDecode(headerB64));
    if (header?.alg !== 'HS256') return null;

    const payload = JSON.parse(base64UrlDecode(payloadB64));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload?.jti || typeof payload.jti !== 'string') return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;

    return payload;
  } catch {
    return null;
  }
}

export function extractSessionToken(req) {
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const jwt = authHeader.slice(7).trim();
    const payload = verifySessionJwt(jwt);
    if (payload?.jti) {
      return { rawToken: payload.jti, via: 'bearer' };
    }
    return { rawToken: null, via: 'bearer-invalid' };
  }

  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (cookieToken && typeof cookieToken === 'string') {
    return { rawToken: cookieToken, via: 'cookie' };
  }

  // Allow signed JWT query token strictly for GET /preview media streaming (e.g. HTML5 <video>)
  if (
    req.method === 'GET' &&
    req.path.endsWith('/preview') &&
    typeof req.query?.auth === 'string' &&
    req.query.auth.trim()
  ) {
    const payload = verifySessionJwt(req.query.auth.trim());
    if (payload?.jti) {
      return { rawToken: payload.jti, via: 'query' };
    }
    return { rawToken: null, via: 'query-invalid' };
  }

  return { rawToken: null, via: 'none' };
}

export function hashSessionToken(rawToken) {
  return crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update(rawToken)
    .digest('hex');
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

function isSecureCookieEnvironment() {
  if (env.NODE_ENV === 'test') return false;
  return env.NODE_ENV === 'production' || Boolean(process.env.RENDER);
}

export function getSessionCookieOptions() {
  const isProd = isSecureCookieEnvironment();
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
  };
}

export function getClearCookieOptions() {
  const isProd = isSecureCookieEnvironment();
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  };
}

export async function requireAuth(req, res, next) {
  try {
    const { rawToken } = extractSessionToken(req);
    if (!rawToken || typeof rawToken !== 'string') {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            storageQuota: true,
            createdAt: true,
          },
        },
      },
    });

    if (!session) {
      res.clearCookie(SESSION_COOKIE_NAME, getClearCookieOptions());
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    if (session.expiresAt <= new Date()) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      res.clearCookie(SESSION_COOKIE_NAME, getClearCookieOptions());
      return res.status(401).json({ error: 'Session expired' });
    }

    req.user = session.user;
    req.sessionRecord = session;
    next();
  } catch (err) {
    next(err);
  }
}
