import { createHash, randomBytes } from 'node:crypto';
import {
  consumeSignInAttempt, dropExpiredSignInAttempts, findProviderUser,
  linkProviderIdentity, storeSignInAttempt,
} from '../data/db.mjs';
import { startSession } from './auth.mjs';

const LIFETIME_SECONDS = 600;
const PROVIDERS = {
  google: {
    authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email',
    profile: googleProfile,
  },
  github: {
    authorizationUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'user:email',
    profile: githubProfile,
  },
};
const randomToken = () => randomBytes(32).toString('base64url');
const hash = (value) => createHash('sha256').update(value).digest('base64url');
const validToken = (value) => /^[\w-]{43}$/.test(value || '');

export function providerConfig(name, env = process.env) {
  const prefix = name.toUpperCase();
  const clientId = env[`${prefix}_CLIENT_ID`]?.trim();
  const clientSecret = env[`${prefix}_CLIENT_SECRET`]?.trim();
  if (!clientId || !clientSecret) return null;
  try {
    const url = new URL(env.PUBLIC_BASE_URL);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) return null;
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    return {
      ...PROVIDERS[name], name, clientId, clientSecret, origin: url.origin, secure: url.protocol === 'https:',
      redirectUri: new URL(`/api/auth/${name}/callback`, url).href,
    };
  } catch {
    return null;
  }
}

const cookieName = (config) => `club_${config.name}_flow`;
export function providerCookie(config, browser = '') {
  return `${cookieName(config)}=${browser}; HttpOnly; SameSite=Lax; Path=/api/auth/${config.name}; Max-Age=${browser ? LIFETIME_SECONDS : 0}${config.secure ? '; Secure' : ''}`;
}

export async function beginProviderSignIn(db, config, user) {
  const state = randomToken();
  const browser = randomToken();
  const verifier = randomToken();
  const now = Date.now();
  await dropExpiredSignInAttempts(db, now);
  await storeSignInAttempt(db, {
    stateHash: hash(config.name + ':' + state), browserHash: hash(browser), verifier,
    userId: user?.id ?? null, expiresAt: now + LIFETIME_SECONDS * 1000,
  });
  const destination = new URL(config.authorizationUrl);
  destination.search = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirectUri, response_type: 'code',
    scope: config.scope, state, code_challenge: hash(verifier), code_challenge_method: 'S256',
  });
  return { destination: destination.href, cookie: providerCookie(config, browser) };
}

async function googleProfile(get) {
  return get('https://openidconnect.googleapis.com/v1/userinfo');
}

async function githubProfile(get) {
  const [user, emails] = await Promise.all([get('https://api.github.com/user'), get('https://api.github.com/user/emails')]);
  if (!Number.isSafeInteger(user?.id) || !Array.isArray(emails)) return null;
  const primary = emails.find((entry) => entry.primary === true);
  return { sub: String(user.id), email: primary?.email, email_verified: primary?.verified };
}

async function fetchIdentity(config, code, verifier, fetcher) {
  try {
    const signal = AbortSignal.timeout(8000);
    const tokens = await fetcher(config.tokenUrl, {
      method: 'POST', redirect: 'error', signal, headers: { Accept: 'application/json' },
      body: new URLSearchParams({
        client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri,
        grant_type: 'authorization_code', code, code_verifier: verifier,
      }),
    });
    if (!tokens.ok) return null;
    const { access_token: token } = await tokens.json();
    if (typeof token !== 'string' || !token) return null;
    // The app obtains the token directly from the configured provider over HTTPS.
    return await config.profile(async (url) => {
      const response = await fetcher(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        redirect: 'error', signal,
      });
      return response.ok ? response.json() : null;
    });
  } catch {
    return null;
  }
}

export async function finishProviderSignIn(db, config, req, params, user, fetcher) {
  const state = params.get('state');
  const prefix = `${cookieName(config)}=`;
  const browser = (req.headers.cookie || '').split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix))?.slice(prefix.length);
  if (!validToken(state) || !validToken(browser)) return { status: 'invalid' };
  const attempt = await consumeSignInAttempt(db, hash(config.name + ':' + state), hash(browser), Date.now());
  if (!attempt || attempt.user_id !== (user?.id ?? null)) return { status: 'invalid' };
  const code = params.get('code');
  if (!code || params.has('error')) return { status: 'cancelled' };

  const identity = await fetchIdentity(config, code, attempt.verifier, fetcher);
  if (!identity) return { status: 'unavailable' };
  if (identity.email_verified !== true || typeof identity.email !== 'string'
      || typeof identity.sub !== 'string' || !identity.sub || identity.sub.length > 255) {
    return { status: 'unverified' };
  }

  if (user) {
    if (identity.email.trim().toLowerCase() !== user.email) return { status: 'different-email' };
    await linkProviderIdentity(db, config.name, identity.sub, user.id);
    const linkedUser = await findProviderUser(db, config.name, identity.sub);
    return { status: linkedUser?.id === user.id ? 'linked' : 'already-linked' };
  }
  const existingUser = await findProviderUser(db, config.name, identity.sub);
  if (!existingUser) return { status: 'link-first' };
  return { status: 'signed-in', session: await startSession(db, existingUser) };
}
