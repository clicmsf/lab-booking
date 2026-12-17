import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { checkDatabase } from '../data/db.mjs';
import { authenticate, clearSessionCookie, currentUser, endSession, sessionCookie } from '../services/auth.mjs';
import { beginProviderSignIn, finishProviderSignIn, providerConfig, providerCookie } from '../services/provider-sign-in.mjs';
import { editEvent, listAttendees, listUpcomingEvents, publishEvent, removeEvent } from '../services/events.mjs';

import { reservePlace, cancelReservation, myRegistrations, RegistrationError } from '../services/registrations.mjs';

import { suggestPoster } from '../services/poster.mjs';

const publicDir = fileURLToPath(new URL('../../public/', import.meta.url));
const pages = {
  '/login': ['login.html', 'text/html; charset=utf-8'],
  '/events': ['events.html', 'text/html; charset=utf-8'],
  '/reservations': ['reservations.html', 'text/html; charset=utf-8'],
  '/events-client.mjs': ['events-client.mjs', 'text/javascript; charset=utf-8'],
  '/reservations-client.mjs': ['reservations-client.mjs', 'text/javascript; charset=utf-8'],
  '/session-client.mjs': ['session-client.mjs', 'text/javascript; charset=utf-8'],
  '/event-editor.mjs': ['event-editor.mjs', 'text/javascript; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
};

function json(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}
function redirect(res, destination, headers = {}) {
  res.writeHead(302, { Location: destination, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', ...headers });
  res.end();
}
class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

async function bodyAsJson(req, limit = 8192) {
  const mediaType = req.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (mediaType !== 'application/json') {
    req.resume();
    throw new RequestError('Send the request body as application/json.', 415);
  }
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > limit) {
      req.resume();
      throw new RequestError('The request body is too large.');
    }
    chunks.push(chunk);
  }
  if (bytes === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError('Send a valid JSON request body.');
  }
}
async function sendPage(res, key, providers = {}) {
  const [name, contentType] = pages[key];
  let contents = await readFile(join(publicDir, name), 'utf8');
  for (const [provider, config] of Object.entries(providers)) {
    if (config) contents = contents.replace(`data-${provider}="disabled"`, `data-${provider}="enabled"`);
  }
  res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(contents);
}

export function createApp(db, {
  google = providerConfig('google'),
  github = providerConfig('github'),
  providerFetch = fetch, poster = suggestPoster, prepareDatabase,
} = {}) {
  const providers = { google, github };
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const route = url.pathname;
      if (req.method === 'GET' && route === '/health') {
        try {
          await prepareDatabase?.();
          await checkDatabase(db);
          return json(res, 200, { status: 'ok', db: 'ok' });
        } catch (error) {
          console.error('Database health check failed:', error.stack);
          return json(res, 503, { status: 'error', db: 'down' });
        }
      }
      if (prepareDatabase) {
        try {
          await prepareDatabase();
        } catch (error) {
          console.error('Database preparation failed:', error.stack);
          return json(res, 503, { error: 'The service is temporarily unavailable. Try again shortly.' });
        }
      }
      const user = await currentUser(db, req);
      if (req.method === 'GET' && route === '/') return redirect(res, user ? '/events' : '/login');
      if (req.method === 'GET' && route === '/login') {
        if (user) return redirect(res, '/events');
        return await sendPage(res, '/login', providers);
      }
      if (req.method === 'GET' && (route === '/events' || route === '/reservations')) {
        if (!user) return redirect(res, '/login');
        return await sendPage(res, route, providers);
      }
      if (req.method === 'GET' && Object.hasOwn(pages, route)) return await sendPage(res, route);
      const providerRoute = route.match(/^\/api\/auth\/(google|github)(?:\/(link|callback))?$/);
      if (providerRoute) {
        const [, name, action] = providerRoute;
        const config = providers[name];
        const page = user ? '/events' : '/login';
        const signingIn = !action && !user && req.method === 'GET';
        const linking = action === 'link' && user && req.method === 'POST';
        if (signingIn || linking) {
          if (!config || (linking && req.headers.origin !== config.origin)) {
            return redirect(res, `${page}?provider=unavailable`);
          }
          const flow = await beginProviderSignIn(db, config, user);
          return redirect(res, flow.destination, { 'Set-Cookie': flow.cookie });
        }
        if (action === 'callback' && req.method === 'GET') {
          if (!config) return redirect(res, `${page}?provider=unavailable`);
          const result = await finishProviderSignIn(db, config, req, url.searchParams, user, providerFetch);
          const cookies = [providerCookie(config)];
          if (result.session) {
            cookies.push(sessionCookie(req, result.session.token));
            return redirect(res, '/events', { 'Set-Cookie': cookies });
          }
          return redirect(res, `${page}?provider=${result.status}`, { 'Set-Cookie': cookies });
        }
      }
      if (req.method === 'POST' && route === '/api/login') {
        const payload = await bodyAsJson(req);
        const signedIn = await authenticate(db, payload?.email, payload?.password);
        if (!signedIn) return json(res, 401, { error: 'Invalid email or password' });
        return json(res, 200, { user: signedIn.user }, { 'Set-Cookie': sessionCookie(req, signedIn.token) });
      }
      if (req.method === 'POST' && route === '/api/logout') {
        await endSession(db, req);
        return json(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie(req) });
      }
      if (req.method === 'GET' && route === '/api/events') {
        if (!user) return json(res, 401, { error: 'Sign in first' });
        return json(res, 200, { events: await listUpcomingEvents(db, user) });
      }
      if (req.method === 'POST' && route === '/api/events') {
        return json(res, 201, { event: await publishEvent(db, user, await bodyAsJson(req)) });
      }
      const eventRoute = route.match(/^\/api\/events\/([^/]+)(\/attendees)?$/);
      if (eventRoute) {
        const id = Number(eventRoute[1]);
        if (eventRoute[2] && req.method === 'GET') {
          return json(res, 200, { attendees: await listAttendees(db, user, id) });
        }
        if (!eventRoute[2] && req.method === 'PATCH') {
          return json(res, 200, { event: await editEvent(db, user, id, await bodyAsJson(req)) });
        }
        if (!eventRoute[2] && req.method === 'DELETE') {
          await removeEvent(db, user, id);
          res.writeHead(204, { 'Cache-Control': 'no-store' });
          return res.end();
        }
      }
      if (req.method === 'POST' && route === '/api/poster-suggestions') {
        if (!user) return json(res,401,{error:'Unauthenticated',message:'Sign in first'});
        const payload = await bodyAsJson(req, 2900000);
        return json(res,200,await poster(user,payload || {}));
      }
      if (route === '/api/registrations' && ['GET','POST'].includes(req.method)) {
        const payload = req.method === 'POST' ? await bodyAsJson(req) : null;
        if (!user) return json(res, 401, { error: 'Unauthenticated', message: 'Sign in first' });
        if (req.method === 'GET') return json(res, 200, { registrations: await myRegistrations(db,user.id) });
        return json(res,201,{registration:await reservePlace(db,user.id,payload?.eventId)});
      }
      if (req.method === 'DELETE' && /^\/api\/registrations\/[^/]+$/.test(route)) {
        if (!user) return json(res,401,{error:'Unauthenticated',message:'Sign in first'});
        await cancelReservation(db,user.id,Number(route.split('/').pop()));
        res.writeHead(204,{'Cache-Control':'no-store'}); return res.end();
      }
      if (req.method === 'GET' && route === '/api/me') {
        if (!user) return json(res, 401, { error: 'Sign in first' });
        return json(res, 200, { user });
      }
      return json(res, 404, { error: 'Not found' });
    } catch (error) {
      if (error instanceof RegistrationError) return json(res,error.status,{error:error.name,message:error.message});
      if (res.headersSent) return res.end();
      if (error instanceof RequestError) return json(res, error.status, { error: error.message });
      console.error('Request failed:', error.stack);
      return json(res, 500, { error: 'Something went wrong on our side.' });
    }
  });
}
